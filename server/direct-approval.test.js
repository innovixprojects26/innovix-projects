import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'

if (process.env.MONGODB_URI || process.env.INNOVIX_REQUIRE_EXPLICIT_MONGO === 'true') {
  throw new Error('Test requires a test-owned disposable MongoMemoryReplSet and refuses external MongoDB URIs')
}
for (const key of Object.keys(process.env)) {
  if (/MONGODB|MONGOMS|RAZORPAY|PAYMENT|DOTENV/i.test(key)) delete process.env[key]
}
process.env.DOTENV_CONFIG_PATH = path.join(os.tmpdir(), `innovix-no-env-${randomUUID()}`)
process.env.DOTENV_CONFIG_OVERRIDE = 'false'
process.env.NODE_ENV = 'test'
process.env.RUN_STARTUP_INITIALIZATION = 'false'
process.env.MONGOMS_RUNTIME_DOWNLOAD = 'false'
process.env.JWT_SECRET = 'isolated-test-jwt-secret-0123456789abcdef'
process.env.CLIENT_URL = 'http://127.0.0.1:5174'

const [{ default: express }, { default: mongoose }, { default: jwt }, { MongoMemoryReplSet }] = await Promise.all([
  import('express'),
  import('mongoose'),
  import('jsonwebtoken'),
  import('mongodb-memory-server'),
])
const { env } = await import('./config/env.js')
const { InternshipApplication } = await import('./models/index.js')
const { Student, StudentSession } = await import('./models/student.js')
const { InternshipDomain } = await import('./models/management.js')
const { InternshipBatch, BatchEnrollment, initializeLearningModels } = await import('./models/learning.js')
const { hashToken, studentCookieName } = await import('./middleware/student-auth.js')
const adminRoutes = (await import('./routes/admin.js')).default
const studentRoutes = (await import('./routes/student.js')).default
const { learningAdminRoutes } = await import('./routes/learning.js')
const { studentHasDomainAccess } = await import('./services/learning-access.js')

test('direct approval remains separate from paid access; verified payment unlocks classes; batch assignment assigns once', async () => {
  const dbName = `apr_${randomUUID().replaceAll('-', '')}`
  let server, mongo, ownedMongo = false
  try {
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: '127.0.0.1' } })
    const mongoUri = mongo.getUri()
    assert.match(mongoUri, /^mongodb:\/\/127\.0\.0\.1:\d+\//)
    ownedMongo = Boolean(mongo.servers?.length && mongoUri)
    assert.equal(ownedMongo, true)
    await mongoose.connect(mongoUri, { dbName, serverSelectionTimeoutMS: 10000 })
    await Promise.all([Student.init(), StudentSession.init(), initializeLearningModels()])
    const app = express()
    app.use(express.json())
    app.use('/admin/learning', learningAdminRoutes)
    app.use('/admin', adminRoutes)
    app.use('/student', studentRoutes)
    app.use((error, _req, res, _next) => res.status(error.status || 500).json({ message: error.message }))
    server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve))
    const token = jwt.sign({ id: 'test-admin' }, env.jwtSecret, { expiresIn: '5m' })
    const request = async (path, method = 'GET', body, cookie) => {
      const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
      return { status: response.status, ...await response.json() }
    }
    for (const [index, domain] of ['Frontend Developer', 'UI/UX Designer', 'Python Developer', 'AI & Machine Learning'].entries()) {
      const meetingUrl = `https://example.test/session/${index}`
      await InternshipDomain.create({ name: domain, liveClassEnabled: true, meetingUrl })
      const student = await Student.create({ fullName: 'Test Learner', email: `student-${index}@example.test`, phone: '+919876543210', college: 'Test College', course: 'BSc', yearOfStudy: 'Final Year', internshipDomain: domain, passwordHash: 'unused-test-hash' })
      const application = await InternshipApplication.create({ name: student.fullName, email: student.email, domain })
      const rawToken = randomBytes(32).toString('hex')
      await StudentSession.create({ student: student._id, tokenHash: hashToken(rawToken), authVersion: 0, expiresAt: new Date(Date.now() + 600000) })
      await Student.updateOne({ _id: student._id }, { $set: { activeSessionHash: hashToken(rawToken) } })
      const cookie = `${studentCookieName()}=${rawToken}`
      const dashboard = async () => (await request('/student/dashboard', 'GET', undefined, cookie)).data
      assert.equal((await request('/student/dashboard', 'GET')).status, 401)
      assert.equal((await dashboard()).liveClassUrl, null)
      assert.equal(await studentHasDomainAccess(student), false)
      const decide = decision => request(`/admin/internships/${application._id}/decision`, 'PATCH', { decision })
      if (index === 3) {
        assert.equal((await decide('Rejected')).status, 200)
        assert.equal((await InternshipApplication.findById(application._id)).status, 'Rejected')
        assert.equal((await dashboard()).liveClassUrl, null)
        assert.equal(await studentHasDomainAccess(student), false)
        assert.equal((await decide('Approved')).status, 409)
        // A separate pending request can subsequently be approved.
        const replacement = await InternshipApplication.create({ name: student.fullName, email: student.email, domain })
        assert.equal((await request(`/admin/internships/${replacement._id}/decision`, 'PATCH', { decision: 'Approved' })).status, 200)
      } else {
        for (let attempt = 0; attempt < 2; attempt++) assert.equal((await decide('Approved')).status, 200)
        assert.equal((await InternshipApplication.findById(application._id)).status, 'Approved')
      }
      assert.equal((await dashboard()).liveClassUrl, null, 'Application approval alone must not unlock live classes')
      assert.equal(await studentHasDomainAccess(student), false, 'Application approval alone must not grant domain access')
      assert.equal(await BatchEnrollment.countDocuments({ student: student._id }), 0)
      let enrollment
      if (index === 0) {
        const batch = await InternshipBatch.create({ name: 'Separate Batch', domain, code: 'TEST-BATCH', mentor: 'Test Mentor', maxStudents: 3, status: 'Active', startDate: new Date(), endDate: new Date(Date.now() + 86400000) })
        const assign = () => request(`/admin/learning/batches/${batch._id}/students`, 'POST', { studentId: student.studentId, applicationId: String(application._id) })
        assert.equal((await assign()).status, 201)
        assert.equal((await assign()).status, 409)
        assert.equal((await decide('Approved')).status, 200)
        assert.equal(await BatchEnrollment.countDocuments({ student: student._id }), 1)
        assert.equal((await dashboard()).liveClassUrl, null, 'Unpaid batch enrollment does not unlock classes')
        enrollment = await BatchEnrollment.findOne({ student: student._id })
      } else {
        const batch = await InternshipBatch.create({ name: `Paid Batch ${index}`, domain, code: `PAID-BATCH-${index}`, mentor: 'Test Mentor', maxStudents: 3, status: 'Active', startDate: new Date(), endDate: new Date(Date.now() + 86400000) })
        enrollment = await BatchEnrollment.create({ student: student._id, batch: batch._id, domain })
      }
      await BatchEnrollment.updateOne(
        { _id: enrollment._id },
        {
          $set: {
            paymentStatus: 'PAID',
            paymentMode: 'test',
            learningAccessStatus: 'UNLOCKED',
            testPayment: {
              status: 'Paid',
              orderId: `order_da_${index}`,
              paymentId: `pay_da_${index}`,
              amount: 49900,
              currency: 'INR',
              verifiedAt: new Date(),
            },
          },
        }
      )
      assert.equal((await dashboard()).liveClassUrl, meetingUrl)
      assert.equal(await studentHasDomainAccess(student), true)
    }
  } finally {
    if (server) {
      server.closeAllConnections?.()
      await new Promise(resolve => server.close(resolve))
    }
    try { if (ownedMongo && mongoose.connection.readyState === 1 && mongoose.connection.name === dbName && mongoose.connection.host === '127.0.0.1') await mongoose.connection.dropDatabase() } finally { await mongoose.disconnect(); await mongo?.stop() }
  }
})
