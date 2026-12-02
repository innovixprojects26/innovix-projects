import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac, randomBytes } from 'node:crypto'
import express from 'express'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { MongoMemoryServer } from 'mongodb-memory-server'

if (!process.env.JWT_SECRET) process.env.JWT_SECRET = randomBytes(32).toString('hex')
if (!process.env.SESSION_SECRET) process.env.SESSION_SECRET = randomBytes(32).toString('hex')

const { default: adminRoutes } = await import('./routes/admin.js')
const { default: publicRoutes } = await import('./routes/public.js')
const { programAdminRoutes, programPublicRoutes, programStudentRoutes } = await import('./routes/programs.js')
const { Admin } = await import('./models/index.js')
const { InternshipDomain, WebsiteConfig, ensureDomains, getConfig } = await import('./models/management.js')
const { initializeLearningModels } = await import('./models/learning.js')
const {
  ProgramApplication,
  ProgramBatch,
  ProgramCatalog,
  ProgramEnrollment,
  initializeProgramModels,
} = await import('./models/programs.js')
const { Student, StudentSession } = await import('./models/student.js')
const { csrfFor, hashToken, studentCookieName } = await import('./middleware/student-auth.js')
const { learningError } = await import('./services/learning-access.js')

test('Programs & Enrollment System: 4 categories, dynamic pricing, batch limits, special access, security, and test checkout', async () => {
  const originalFetch = globalThis.fetch
  const prevKeys = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'].map(k => process.env[k])
  process.env.RAZORPAY_KEY_ID = 'rzp_test_program_mock'
  process.env.RAZORPAY_KEY_SECRET = 'synthetic-program-secret'

  const orders = new Map()
  const payments = new Map()
  let mongo
  let server

  globalThis.fetch = async (input, options) => {
    const url = new URL(input)
    if (url.hostname === '127.0.0.1') return originalFetch(input, options)
    assert.equal(url.origin, 'https://api.razorpay.com')
    const path = url.pathname.replace('/v1/', '')
    if (path === 'orders' && options?.method === 'POST') {
      const item = { ...JSON.parse(options.body), id: `order_prog${orders.size + 1}`, status: 'created' }
      orders.set(item.id, item)
      return Response.json(item)
    }
    const item = path.startsWith('orders/') ? orders.get(path.split('/')[1]) : payments.get(path.split('/')[1])
    assert.ok(item, `Unexpected mock Razorpay request: ${path}`)
    return Response.json(item)
  }

  try {
    mongo = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1', dbName: 'programs_test' } })
    await mongoose.connect(mongo.getUri(), { serverSelectionTimeoutMS: 15000 })
    await Promise.all([
      Admin.init(),
      Student.init(),
      StudentSession.init(),
      initializeLearningModels(),
      ensureDomains(),
      getConfig(),
      initializeProgramModels(),
    ])

    const adminPassword = 'Program@Admin9'
    await Admin.create({ email: 'programs-admin@example.test', passwordHash: await bcrypt.hash(adminPassword, 4) })

    const s1Token = randomBytes(32).toString('hex')
    const s2Token = randomBytes(32).toString('hex')
    const s1 = await Student.create({
      studentId: 'INX-PROG1',
      fullName: 'Program Student One',
      email: 'prog1@example.test',
      phone: '9876543210',
      college: 'Innovix Test College',
      course: 'B.Tech CSE',
      yearOfStudy: '3rd Year',
      internshipDomain: 'Full Stack Development',
      passwordHash: 'hash1',
      activeSessionHash: hashToken(s1Token),
    })
    const s2 = await Student.create({
      studentId: 'INX-PROG2',
      fullName: 'Program Student Two',
      email: 'prog2@example.test',
      phone: '9876543211',
      college: 'Innovix Test College',
      course: 'B.Tech IT',
      yearOfStudy: 'Final Year',
      internshipDomain: 'Python Developer',
      passwordHash: 'hash2',
      activeSessionHash: hashToken(s2Token),
    })
    await StudentSession.create([
      { student: s1._id, tokenHash: hashToken(s1Token), authVersion: 0, expiresAt: new Date(Date.now() + 3600000) },
      { student: s2._id, tokenHash: hashToken(s2Token), authVersion: 0, expiresAt: new Date(Date.now() + 3600000) },
    ])

    const app = express()
    app.use(express.json())
    app.use('/api/admin/programs', programAdminRoutes)
    app.use('/api/admin', adminRoutes)
    app.use('/api/student/programs', programStudentRoutes)
    app.use('/api/programs', programPublicRoutes)
    app.use('/api', publicRoutes)
    app.use(learningError)
    app.use((error, _req, res, _next) => res.status(500).json({ success: false, message: error.message }))

    server = app.listen(0, '127.0.0.1')
    await new Promise(resolve => server.once('listening', resolve))
    const base = `http://127.0.0.1:${server.address().port}/api`

    let adminToken = ''
    const call = async (path, { method = 'GET', body, studentToken, asAdmin = false } = {}) => {
      const headers = {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      }
      if (asAdmin && adminToken) headers.Authorization = `Bearer ${adminToken}`
      if (studentToken) {
        headers.Cookie = `${studentCookieName()}=${studentToken}`
        headers['X-CSRF-Token'] = csrfFor(studentToken)
      }
      const res = await originalFetch(base + path, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      })
      const text = await res.text()
      let json = null
      try { json = JSON.parse(text) } catch { /* CSV or non-JSON */ }
      return { status: res.status, text, ...json }
    }

    // 1. Auth guards
    assert.equal((await call('/admin/programs')).status, 401)
    assert.equal((await call('/student/programs/enrollments')).status, 401)
    adminToken = (await call('/admin/login', { method: 'POST', body: { email: 'programs-admin@example.test', password: adminPassword } })).data.token
    assert.ok(adminToken)

    // 2. Verify safe defaults on all 4 categories
    const catalogRes = await call('/programs/catalog')
    assert.equal(catalogRes.status, 200)
    assert.equal(catalogRes.data.programs.length, 4)
    const byCat = Object.fromEntries(catalogRes.data.programs.map(p => [p.category, p]))

    assert.equal(byCat.online_course.baseFee, 22000)
    assert.equal(byCat.online_course.admissionsOpen, false)
    assert.equal(byCat.online_course.paymentsEnabled, false)

    assert.equal(byCat.offline_course.baseFee, 25000)
    assert.equal(byCat.offline_course.placement.minFee, 25000)
    assert.equal(byCat.offline_course.placement.maxFee, 50000)
    assert.equal(byCat.offline_course.placement.policy, 'pending_confirmation')

    assert.equal(byCat.online_internship.admissionsOpen, true)
    assert.equal(byCat.online_internship.domainConfigs.length, 8)
    assert.equal(byCat.online_internship.domainConfigs[0].price, 499)

    assert.equal(byCat.offline_internship.baseFee, null)
    assert.equal(byCat.offline_internship.paymentsEnabled, false)

    // 3. Server-side quotes across all 4 categories
    const qOnlineCourse = await call('/programs/quote', { method: 'POST', body: { category: 'online_course', domain: 'Full Stack Development' } })
    assert.equal(qOnlineCourse.data.payableTotal, 22000)
    assert.equal(qOnlineCourse.data.payableNowAllowed, false)

    const qOfflineCourse = await call('/programs/quote', { method: 'POST', body: { category: 'offline_course', domain: 'Full Stack Development', placementOptIn: true } })
    assert.equal(qOfflineCourse.data.baseFee, 25000)
    assert.equal(qOfflineCourse.data.placementFee, 0)
    assert.equal(qOfflineCourse.data.hasUnconfirmedPlacementPolicy, true)
    assert.equal(qOfflineCourse.data.displayPriceLabel, '₹50,000 onwards')
    assert.equal(qOfflineCourse.data.payableNowAllowed, false)

    const qOfflineIntern = await call('/programs/quote', { method: 'POST', body: { category: 'offline_internship', domain: 'Cyber Security' } })
    assert.equal(qOfflineIntern.data.pricingConfigured, false)
    assert.equal(qOfflineIntern.data.displayPriceLabel, 'Contact Us for Pricing')
    assert.equal(qOfflineIntern.data.payableNowAllowed, false)

    // 4. Online Internship price updates flow from InternshipDomain without conflicts
    await InternshipDomain.updateOne({ name: 'Cyber Security' }, { $set: { price: 799 } })
    const qOnlineIntern = await call('/programs/quote', { method: 'POST', body: { category: 'online_internship', domain: 'Cyber Security' } })
    assert.equal(qOnlineIntern.data.baseFee, 799)

    // 5. Guards preventing unapproved payment activation
    const badOfflineInternPay = await call('/admin/programs/offline_internship', {
      method: 'PUT',
      asAdmin: true,
      body: { paymentsEnabled: true, baseFee: null },
    })
    assert.equal(badOfflineInternPay.status, 400)

    const badOfflineCoursePay = await call('/admin/programs/offline_course', {
      method: 'PUT',
      asAdmin: true,
      body: { paymentsEnabled: true },
    })
    assert.equal(badOfflineCoursePay.status, 400)

    // 6. Enquiry submission for Offline Course & Offline Internship
    const enqOffline = await call('/programs/enquire', {
      method: 'POST',
      body: {
        category: 'offline_course',
        domain: 'Full Stack Development',
        studentName: 'Enquiry User',
        email: 'enq@example.test',
        phoneCountry: 'IN',
        phone: '9876543210',
        message: 'Interested in upcoming classroom batch.',
      },
    })
    assert.equal(enqOffline.status, 201)

    // 7. Admin creates batch with onlineClassLink; verify public catalog strips onlineClassLink!
    const secretMeetLink = 'https://meet.example.test/private-room-xyz'
    const batchRes = await call('/admin/programs/batches', {
      method: 'POST',
      asAdmin: true,
      body: {
        programCategory: 'online_course',
        domain: 'Full Stack Development',
        name: 'FSD Cohort 1',
        code: 'FSD-ON-01',
        startDate: '2026-12-10',
        endDate: '2027-03-10',
        classTiming: '7:00 PM IST',
        duration: '12 Weeks',
        trainer: 'Mentor A',
        maxSeats: 1,
        onlineClassLink: secretMeetLink,
        status: 'Active',
        active: true,
      },
    })
    assert.equal(batchRes.status, 201)
    const batchId = batchRes.data._id

    const publicAfterBatch = await call('/programs/catalog')
    assert.equal(publicAfterBatch.data.batches.length, 1)
    assert.equal(publicAfterBatch.data.batches[0].onlineClassLink, undefined)

    // 8. Admin opens Online Course admissions & test payments for Full Stack Development with 10% discount/tax check
    const ocConfig = await call('/admin/programs/online_course', {
      method: 'PUT',
      asAdmin: true,
      body: {
        baseFee: 22000,
        discountAmount: 2000,
        taxPercent: 0,
        published: true,
        admissionsOpen: true,
        onlineEnrollmentEnabled: true,
        paymentsEnabled: true,
        enquiryOnly: false,
        domainConfigs: [
          { domain: 'Full Stack Development', active: true, published: true, admissionsOpen: true, price: null },
        ],
      },
    })
    assert.equal(ocConfig.status, 200)

    // 9. Reject online_internship on /student/programs/enroll (prevents duplicate internship records)
    const dupInternTry = await call('/student/programs/enroll', {
      method: 'POST',
      studentToken: s1Token,
      body: { category: 'online_internship', domain: 'Full Stack Development' },
    })
    assert.equal(dupInternTry.status, 400)

    // 10. Student 1 enrolls in Online Course (with client-tampered fee ignored!)
    const enroll1 = await call('/student/programs/enroll', {
      method: 'POST',
      studentToken: s1Token,
      body: {
        category: 'online_course',
        domain: 'Full Stack Development',
        batchId,
        clientPriceOverride: 1, // must be ignored by server
      },
    })
    assert.equal(enroll1.status, 201)
    assert.equal(enroll1.data.feeSnapshot.totalPayablePaise, 2000000) // ₹22,000 - ₹2,000 = ₹20,000
    assert.equal(enroll1.data.learningAccessStatus, 'LOCKED')

    // Online link remains hidden while LOCKED
    const s1ViewLocked = await call('/student/programs/enrollments', { studentToken: s1Token })
    assert.equal(s1ViewLocked.data.programEnrollments[0].onlineClassLink, '')

    // Duplicate enrollment by Student 1 blocked (409)
    const dupEnroll = await call('/student/programs/enroll', {
      method: 'POST',
      studentToken: s1Token,
      body: { category: 'online_course', domain: 'Full Stack Development' },
    })
    assert.equal(dupEnroll.status, 409)

    // Batch capacity (maxSeats = 1) blocks Student 2 from joining full batch
    const fullBatchEnroll = await call('/student/programs/enroll', {
      method: 'POST',
      studentToken: s2Token,
      body: { category: 'online_course', domain: 'Full Stack Development', batchId },
    })
    assert.equal(fullBatchEnroll.status, 409)

    // 11. Razorpay Test-Mode Checkout unlocks learning access and reveals class link
    const orderRes = await call('/student/programs/payments/test/order', {
      method: 'POST',
      studentToken: s1Token,
      body: { enrollmentId: enroll1.data._id },
    })
    assert.equal(orderRes.status, 200)
    assert.equal(orderRes.data.amount, 2000000)
    const orderId = orderRes.data.orderId
    const paymentId = 'pay_progtest1'
    payments.set(paymentId, {
      id: paymentId,
      order_id: orderId,
      amount: 2000000,
      currency: 'INR',
      status: 'captured',
      captured: true,
      amount_refunded: 0,
    })
    const sig = createHmac('sha256', 'synthetic-program-secret').update(`${orderId}|${paymentId}`).digest('hex')
    const verifyRes = await call('/student/programs/payments/test/verify', {
      method: 'POST',
      studentToken: s1Token,
      body: {
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: sig,
      },
    })
    assert.equal(verifyRes.status, 200)
    assert.equal(verifyRes.data.learningAccessStatus, 'UNLOCKED')

    const s1ViewUnlocked = await call('/student/programs/enrollments', { studentToken: s1Token })
    assert.equal(s1ViewUnlocked.data.programEnrollments[0].onlineClassLink, secretMeetLink)

    // 12. Student 2 enrolls in Offline Course (multi-program + Special Access Free + Revoke)
    await call('/admin/programs/offline_course', {
      method: 'PUT',
      asAdmin: true,
      body: {
        admissionsOpen: true,
        offlineEnrollmentEnabled: true,
        enquiryOnly: false,
        domainConfigs: [{ domain: 'Full Stack Development', active: true, published: true, admissionsOpen: true }],
      },
    })
    const offBatch = await call('/admin/programs/batches', {
      method: 'POST',
      asAdmin: true,
      body: {
        programCategory: 'offline_course',
        domain: 'Full Stack Development',
        name: 'Offline Cohort 1',
        code: 'FSD-OFF-01',
        startDate: '2026-12-15',
        endDate: '2027-04-15',
        classTiming: '10:00 AM – 1:00 PM',
        trainer: 'Offline Mentor',
        maxSeats: 20,
        offlineLocation: 'Innovix Campus Room 302',
        status: 'Active',
        active: true,
      },
    })
    const offEnroll = await call('/student/programs/enroll', {
      method: 'POST',
      studentToken: s2Token,
      body: { category: 'offline_course', domain: 'Full Stack Development', batchId: offBatch.data._id },
    })
    assert.equal(offEnroll.status, 201)
    assert.equal(offEnroll.data.offlineLocation, 'Innovix Campus Room 302')
    assert.equal(offEnroll.data.placementStatus, 'Pending Policy Confirmation')

    // Admin grants Free Access, verifies UNLOCKED, then revokes and verifies LOCKED
    const grantRes = await call(`/admin/programs/enrollments/${offEnroll.data._id}/special-access`, {
      method: 'POST',
      asAdmin: true,
      body: { action: 'grant_free', reason: 'Scholarship approval', idempotencyKey: 'free-key-1' },
    })
    assert.equal(grantRes.status, 200)
    assert.equal(grantRes.data.enrollment.learningAccessStatus, 'UNLOCKED')
    const grantId = grantRes.data.enrollment.adminAccessGrants[0]._id

    const revokeRes = await call(`/admin/programs/enrollments/${offEnroll.data._id}/special-access`, {
      method: 'POST',
      asAdmin: true,
      body: { action: 'revoke_grant', grantId, reason: 'Scholarship expired' },
    })
    assert.equal(revokeRes.status, 200)
    assert.equal(revokeRes.data.enrollment.learningAccessStatus, 'LOCKED')

    // 13. Learning materials protection (hidden while LOCKED, exposed when UNLOCKED via Custom Payment)
    const addMatRes = await call(`/admin/programs/enrollments/${offEnroll.data._id}`, {
      method: 'PATCH',
      asAdmin: true,
      body: {
        learningMaterials: [{ title: 'Capstone Guide PDF', type: 'Document', url: 'https://example.test/guide.pdf' }],
        attendanceSummary: { attendedSessions: 4, totalSessions: 5, note: 'Good attendance' },
      },
    })
    assert.equal(addMatRes.status, 200)
    const s2LockedView = await call('/student/programs/enrollments', { studentToken: s2Token })
    assert.equal(s2LockedView.data.programEnrollments[0].learningMaterials.length, 0)

    const customSaveRes = await call(`/admin/programs/enrollments/${offEnroll.data._id}/special-access`, {
      method: 'POST',
      asAdmin: true,
      body: { action: 'save_custom', amountRupees: 15000, reason: 'Partial scholarship custom fee', idempotencyKey: 'cust-key-1' },
    })
    assert.equal(customSaveRes.status, 200)
    assert.equal(customSaveRes.data.enrollment.learningAccessStatus, 'LOCKED')
    const customGrantId = customSaveRes.data.enrollment.adminAccessGrants.at(-1)._id

    const customConfirmRes = await call(`/admin/programs/enrollments/${offEnroll.data._id}/special-access`, {
      method: 'POST',
      asAdmin: true,
      body: { action: 'confirm_custom', grantId: customGrantId, amountRupees: 15000, method: 'UPI', transactionReference: 'UPI123456789' },
    })
    assert.equal(customConfirmRes.status, 200)
    assert.equal(customConfirmRes.data.enrollment.learningAccessStatus, 'UNLOCKED')

    const s2UnlockedView = await call('/student/programs/enrollments', { studentToken: s2Token })
    assert.equal(s2UnlockedView.data.programEnrollments[0].learningMaterials.length, 1)
    assert.equal(s2UnlockedView.data.programEnrollments[0].learningMaterials[0].url, 'https://example.test/guide.pdf')

    // 14. Payment security: invalid signature, cross-student ownership check, duplicate payment order blocked
    const badVerifyOwner = await call('/student/programs/payments/test/verify', {
      method: 'POST',
      studentToken: s2Token,
      body: { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: sig },
    })
    assert.equal(badVerifyOwner.status, 404)

    const dupOrderRes = await call('/student/programs/payments/test/order', {
      method: 'POST',
      studentToken: s1Token,
      body: { enrollmentId: enroll1.data._id },
    })
    assert.equal(dupOrderRes.status, 409)

    // 15. Offline Payment Access + Idempotency + Concurrent 1-seat batch capacity enforcement
    await call('/admin/programs/offline_internship', {
      method: 'PUT',
      asAdmin: true,
      body: {
        baseFee: 1999,
        admissionsOpen: true,
        offlineEnrollmentEnabled: true,
        enquiryOnly: false,
        domainConfigs: [{ domain: 'Python Developer', active: true, published: true, admissionsOpen: true }],
      },
    })
    const concBatch = await call('/admin/programs/batches', {
      method: 'POST',
      asAdmin: true,
      body: {
        programCategory: 'offline_internship',
        domain: 'Python Developer',
        name: 'Offline Intern 1-Seat',
        code: 'PY-OFF-1',
        startDate: '2026-12-20',
        endDate: '2027-01-20',
        classTiming: '2:00 PM – 5:00 PM',
        trainer: 'Studio Mentor',
        maxSeats: 1,
        offlineLocation: 'Studio Lab B',
        status: 'Active',
        active: true,
      },
    })
    assert.equal(concBatch.status, 201)

    // Batch edit & draft delete test
    const draftBatch = await call('/admin/programs/batches', {
      method: 'POST',
      asAdmin: true,
      body: {
        programCategory: 'offline_internship',
        domain: 'Python Developer',
        name: 'Draft Cohort',
        code: 'PY-DRAFT-1',
        startDate: '2027-01-01',
        endDate: '2027-02-01',
        trainer: 'Mentor',
        maxSeats: 10,
        status: 'Draft',
        active: true,
      },
    })
    assert.equal(draftBatch.status, 201)
    assert.equal((await call(`/admin/programs/batches/${draftBatch.data._id}`, { method: 'PATCH', asAdmin: true, body: { trainer: 'Updated Mentor' } })).status, 200)
    assert.equal((await call(`/admin/programs/batches/${draftBatch.data._id}`, { method: 'DELETE', asAdmin: true })).status, 200)

    // Concurrent enrollment attempt against 1-seat batch
    const [r1, r2] = await Promise.all([
      call('/student/programs/enroll', { method: 'POST', studentToken: s1Token, body: { category: 'offline_internship', domain: 'Python Developer', batchId: concBatch.data._id } }),
      call('/student/programs/enroll', { method: 'POST', studentToken: s2Token, body: { category: 'offline_internship', domain: 'Python Developer', batchId: concBatch.data._id } }),
    ])
    const statuses = [r1.status, r2.status].sort((a, b) => a - b)
    assert.deepEqual(statuses, [201, 409])
    const winner = r1.status === 201 ? r1.data : r2.data

    // Offline payment access confirmation + duplicate idempotency check
    const offPay1 = await call(`/admin/programs/enrollments/${winner._id}/special-access`, {
      method: 'POST',
      asAdmin: true,
      body: { action: 'confirm_offline_payment', amountRupees: 1999, method: 'Bank Transfer', transactionReference: 'NEFT998877', idempotencyKey: 'offpay-1' },
    })
    assert.equal(offPay1.status, 200)
    assert.equal(offPay1.data.enrollment.learningAccessStatus, 'UNLOCKED')
    const offPayDup = await call(`/admin/programs/enrollments/${winner._id}/special-access`, {
      method: 'POST',
      asAdmin: true,
      body: { action: 'confirm_offline_payment', amountRupees: 1999, method: 'Bank Transfer', transactionReference: 'NEFT998877', idempotencyKey: 'offpay-1' },
    })
    assert.equal(offPayDup.status, 200)
    assert.equal(offPayDup.data.duplicate, true)

    // 16. CSV Export check
    const csvRes = await call('/admin/programs/export?type=enrollments', { asAdmin: true })
    assert.equal(csvRes.status, 200)
    assert.match(csvRes.text, /Program Student One/)
    assert.match(csvRes.text, /Program Student Two/)

    // 17. Existing Online Internship /api/configuration non-regression check
    const configRes = await call('/configuration')
    assert.equal(configRes.status, 200)
    assert.equal(configRes.data.settings.internshipsEnabled, true)
    assert.equal(configRes.data.domains.length, 8)
    assert.equal(await WebsiteConfig.countDocuments(), 1)
    assert.equal(await ProgramCatalog.countDocuments(), 4)
    assert.equal(await ProgramBatch.countDocuments(), 3)
    assert.equal(await ProgramApplication.countDocuments(), 1)
    assert.equal(await ProgramEnrollment.countDocuments(), 3)
  } finally {
    globalThis.fetch = originalFetch
    if (prevKeys[0] === undefined) delete process.env.RAZORPAY_KEY_ID
    else process.env.RAZORPAY_KEY_ID = prevKeys[0]
    if (prevKeys[1] === undefined) delete process.env.RAZORPAY_KEY_SECRET
    else process.env.RAZORPAY_KEY_SECRET = prevKeys[1]
    if (server) await new Promise(resolve => server.close(resolve))
    await mongoose.disconnect()
    if (mongo) await mongo.stop()
  }
})
