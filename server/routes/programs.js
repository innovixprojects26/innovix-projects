import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { audit, validateId } from '../controllers/management.js'
import * as programs from '../controllers/programs.js'
import { requireAuth } from '../middleware/auth.js'
import { checkStudentOrigin, requireStudent, requireStudentCsrf } from '../middleware/student-auth.js'
import { learningError } from '../services/learning-access.js'

const rateLimitMessage = (_req, res) => res.status(429).json({ success: false, message: 'Too many attempts. Please try again later.' })

const noStore = (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
}

const createLimit = (name, limit, windowMs = 15 * 60 * 1000, byStudent = false) => rateLimit({
  windowMs,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  identifier: name,
  handler: rateLimitMessage,
  ...(byStudent ? { keyGenerator: req => `student:${String(req.student?._id || 'unknown')}` } : {}),
})

// ─── Public Routes (/api/programs) ───────────────────────────────────────────
export const programPublicRoutes = Router()
programPublicRoutes.use(noStore)
programPublicRoutes.get('/catalog', programs.publicCatalog)
programPublicRoutes.post('/quote', createLimit('program-quote', 60, 60 * 1000), programs.quoteProgram)
programPublicRoutes.post('/enquire', createLimit('program-enquiry', 20), programs.submitApplication)
programPublicRoutes.use(learningError)

// ─── Student Routes (/api/student/programs) ──────────────────────────────────
export const programStudentRoutes = Router()
programStudentRoutes.use(requireStudent, noStore)
programStudentRoutes.get('/enrollments', programs.studentEnrollments)
programStudentRoutes.post('/enroll', checkStudentOrigin, requireStudentCsrf, createLimit('program-enroll', 10, 15 * 60 * 1000, true), programs.enrollProgram)
programStudentRoutes.post('/payments/test/order', checkStudentOrigin, requireStudentCsrf, createLimit('program-test-order', 10, 15 * 60 * 1000, true), programs.createProgramTestOrder)
programStudentRoutes.post('/payments/test/verify', checkStudentOrigin, requireStudentCsrf, createLimit('program-test-verify', 20, 15 * 60 * 1000, true), programs.verifyProgramTestOrder)
programStudentRoutes.use(learningError)

// ─── Admin Routes (/api/admin/programs) ──────────────────────────────────────
export const programAdminRoutes = Router()
programAdminRoutes.use(requireAuth, noStore, audit)
programAdminRoutes.param('id', (req, res, next) => validateId(req, res, next))
programAdminRoutes.get('/', programs.adminOverview)
programAdminRoutes.get('/export', programs.exportProgramRecords)
programAdminRoutes.put('/:category', programs.updateProgramConfig)
programAdminRoutes.post('/batches', programs.saveProgramBatch)
programAdminRoutes.patch('/batches/:id', programs.saveProgramBatch)
programAdminRoutes.delete('/batches/:id', programs.deleteProgramBatch)
programAdminRoutes.patch('/applications/:id', programs.decideProgramApplication)
programAdminRoutes.patch('/enrollments/:id', programs.updateProgramEnrollment)
programAdminRoutes.post('/enrollments/:id/special-access', programs.programSpecialAccess)
programAdminRoutes.use(learningError)
