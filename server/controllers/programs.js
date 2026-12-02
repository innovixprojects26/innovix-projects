import {
  DEFAULT_PROGRAM_TEMPLATES,
  PLACEMENT_PAYMENT_TIMINGS,
  PLACEMENT_POLICIES,
  PROGRAM_APPLICATION_STATUSES,
  PROGRAM_BATCH_STATUSES,
  PROGRAM_CATEGORY_KEYS,
  PROGRAM_ENROLLMENT_STATUSES,
  calculateProgramFee,
} from '../../shared/programs.js'
import { normalizeInternshipDomain, sameInternshipDomain } from '../../shared/internship-domain.js'
import { normalizePhone } from '../../shared/phone.js'
import { studentDomains } from '../../shared/student.js'
import { BatchEnrollment } from '../models/learning.js'
import { AdminActivity, InternshipDomain, getConfig } from '../models/management.js'
import {
  ProgramApplication,
  ProgramBatch,
  ProgramCatalog,
  ProgramEnrollment,
} from '../models/programs.js'
import { loadStudentSession } from '../middleware/student-auth.js'
import { id, problem } from '../services/learning-access.js'
import { paise, razorpay, testCredentials, verifiedPayment } from '../services/razorpay-test.js'
import { clean, fail, respond, validateEmail, validateUrl } from '../utils/api.js'

const ENROLLABLE_PROGRAM_CATEGORIES = ['online_course', 'offline_course', 'offline_internship']

function publicBatchView(batch) {
  const maxSeats = Number(batch.maxSeats || 0)
  const enrolled = Number(batch.enrollmentCount || 0)
  return {
    _id: batch._id,
    programCategory: batch.programCategory,
    domain: batch.domain,
    name: batch.name,
    code: batch.code,
    startDate: batch.startDate,
    endDate: batch.endDate,
    classTiming: batch.classTiming || '',
    duration: batch.duration || '',
    trainer: batch.trainer,
    offlineLocation: batch.offlineLocation || '',
    maxSeats,
    enrollmentCount: enrolled,
    seatsRemaining: Math.max(0, maxSeats - enrolled),
    admissionOpenDate: batch.admissionOpenDate || null,
    admissionCloseDate: batch.admissionCloseDate || null,
    status: batch.status,
    active: batch.active,
  }
}

async function loadMergedCatalogs() {
  const [savedDocs, internshipDomains, siteConfig] = await Promise.all([
    ProgramCatalog.find().lean(),
    InternshipDomain.find({ name: { $in: studentDomains } }).lean(),
    getConfig(),
  ])

  const savedByCategory = new Map(savedDocs.map(doc => [doc.category, doc]))
  const domainByName = new Map(internshipDomains.map(d => [normalizeInternshipDomain(d.name) || d.name, d]))

  const programs = PROGRAM_CATEGORY_KEYS.map(category => {
    const fallback = DEFAULT_PROGRAM_TEMPLATES[category]
    const saved = savedByCategory.get(category)
    const base = saved ? { ...fallback, ...saved } : { ...fallback }

    if (category === 'online_internship') {
      // Existing InternshipDomain + WebsiteConfig remain authoritative for Online Internship pricing & admissions.
      const mergedDomains = studentDomains.map(domainName => {
        const dbDomain = domainByName.get(domainName)
        return {
          domain: domainName,
          active: dbDomain ? Boolean(dbDomain.active) : true,
          published: dbDomain ? Boolean(dbDomain.active) : true,
          admissionsOpen: dbDomain ? Boolean(siteConfig.settings.internshipsEnabled && siteConfig.settings.internshipApplicationsEnabled && dbDomain.applicationsOpen) : false,
          price: dbDomain && typeof dbDomain.price === 'number' ? dbDomain.price : 499,
          duration: base.duration || '4 Weeks',
          description: dbDomain?.description || '',
          liveClassEnabled: Boolean(dbDomain?.liveClassEnabled),
          recordedClassesEnabled: Boolean(dbDomain?.recordedClassesEnabled),
          syllabus: base.syllabus || [],
        }
      })
      return {
        ...base,
        baseFee: null,
        published: Boolean(siteConfig.settings.internshipsEnabled),
        admissionsOpen: Boolean(siteConfig.settings.internshipsEnabled && siteConfig.settings.internshipApplicationsEnabled),
        onlineEnrollmentEnabled: Boolean(siteConfig.settings.internshipsEnabled),
        paymentsEnabled: Boolean(siteConfig.settings.internshipPaymentsEnabled),
        enquiryOnly: false,
        domainConfigs: mergedDomains,
      }
    }

    const existingDomainsMap = new Map(
      (base.domainConfigs || []).map(item => [normalizeInternshipDomain(item.domain) || item.domain, item])
    )
    const normalizedDomains = studentDomains.map(domainName => {
      const entry = existingDomainsMap.get(domainName)
      return {
        domain: domainName,
        active: entry ? Boolean(entry.active) : true,
        published: entry ? Boolean(entry.published) : false,
        admissionsOpen: entry ? Boolean(entry.admissionsOpen) : false,
        price: entry && typeof entry.price === 'number' ? entry.price : null,
        duration: entry?.duration || base.duration || '',
        description: entry?.description || '',
        syllabus: Array.isArray(entry?.syllabus) ? entry.syllabus : [],
      }
    })

    return {
      ...base,
      domainConfigs: normalizedDomains,
    }
  })

  return { programs, siteConfig }
}

function findDomainConfig(program, domainName) {
  const normalized = normalizeInternshipDomain(domainName)
  if (!normalized) return null
  return (program?.domainConfigs || []).find(item => sameInternshipDomain(item.domain, normalized)) || null
}

function batchAdmissionOpen(batch, now = new Date()) {
  if (!batch || !batch.active || !['Upcoming', 'Active'].includes(batch.status)) return false
  if (batch.admissionOpenDate && new Date(batch.admissionOpenDate) > now) return false
  if (batch.admissionCloseDate && new Date(batch.admissionCloseDate) < now) return false
  if ((batch.enrollmentCount ?? 0) >= (batch.maxSeats ?? 0)) return false
  return true
}

function cleanStringList(input, maxItems = 30, maxLen = 300) {
  if (!Array.isArray(input)) return []
  return input
    .map(item => (typeof item === 'string' ? item.trim().slice(0, maxLen) : ''))
    .filter(Boolean)
    .slice(0, maxItems)
}

function csvCell(value) {
  let str = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`
  return `"${str.replace(/"/g, '""')}"`
}

// ─── Public Controllers ──────────────────────────────────────────────────────

export async function publicCatalog(_req, res) {
  const [{ programs, siteConfig }, batches] = await Promise.all([
    loadMergedCatalogs(),
    ProgramBatch.find({ active: true, status: { $in: ['Upcoming', 'Active'] } }).sort({ startDate: 1 }).limit(300).lean(),
  ])

  res.set('Cache-Control', 'no-store')
  if (siteConfig.settings.programsEnabled === false) {
    return respond(res, { programsEnabled: false, programs: [], batches: [] })
  }

  return respond(res, {
    programsEnabled: true,
    programs: programs.filter(item => item.published !== false).map(item => ({
      ...item,
      benefits: (item.benefits || []).filter(b => b.enabled !== false),
    })),
    batches: batches.map(publicBatchView),
  })
}

export async function quoteProgram(req, res) {
  const { category, domain, placementOptIn } = req.body || {}
  if (!PROGRAM_CATEGORY_KEYS.includes(category)) return fail(res, 'Select a valid program category.')
  const normalizedDomain = normalizeInternshipDomain(domain)
  if (!normalizedDomain) return fail(res, 'Select a valid domain.')

  const { programs } = await loadMergedCatalogs()
  const program = programs.find(item => item.category === category)
  if (!program || !program.published) return fail(res, 'Selected program is currently unavailable.', 404)

  const quote = calculateProgramFee(program, {
    domain: normalizedDomain,
    includeOptionalPlacement: Boolean(placementOptIn),
  })
  const domainConfig = findDomainConfig(program, normalizedDomain)
  return respond(res, {
    category,
    domain: normalizedDomain,
    domainConfig,
    placement: program.placement,
    ...quote,
  })
}

export async function submitApplication(req, res) {
  const { programs, siteConfig } = await loadMergedCatalogs()
  if (siteConfig.settings.programsEnabled === false) {
    return fail(res, 'Programs & Enquiries are currently unavailable.', 403)
  }

  const body = req.body || {}
  const { category, domain, batchId, studentName, email, college, degreeCourse, studyYear, message, placementOptIn } = body
  if (!ENROLLABLE_PROGRAM_CATEGORIES.includes(category)) {
    return fail(res, 'Online internship applications use the internship application workflow.')
  }

  const normalizedDomain = normalizeInternshipDomain(domain)
  if (!normalizedDomain) return fail(res, 'Select a valid domain.')
  if (typeof studentName !== 'string' || !studentName.trim() || !validateEmail(email)) {
    return fail(res, 'Enter your full name and a valid email address.')
  }

  let phone
  try {
    phone = normalizePhone(body.phoneCountry, body.phone, true)
  } catch (err) {
    return fail(res, err.message)
  }

  const program = programs.find(item => item.category === category)
  if (!program || !program.published) return fail(res, 'Selected program is currently unavailable.', 404)

  let selectedBatch = null
  if (batchId) {
    if (!id(batchId)) return fail(res, 'Invalid batch selected.')
    selectedBatch = await ProgramBatch.findOne({
      _id: batchId,
      programCategory: category,
      active: true,
    }).lean()
    if (!selectedBatch || !sameInternshipDomain(selectedBatch.domain, normalizedDomain)) {
      return fail(res, 'Selected batch does not match this program and domain.')
    }
  }

  const student = await loadStudentSession(req).catch(() => null)
  const quote = calculateProgramFee(program, {
    domain: normalizedDomain,
    includeOptionalPlacement: Boolean(placementOptIn),
  })

  const created = await ProgramApplication.create({
    category,
    programType: program.programType,
    learningMode: program.learningMode,
    domain: normalizedDomain,
    batch: selectedBatch?._id,
    student: student?._id,
    studentName: clean(studentName, 120),
    email: email.trim().toLowerCase(),
    ...phone,
    college: clean(college || '', 180),
    degreeCourse: clean(degreeCourse || '', 160),
    studyYear: clean(studyYear || '', 80),
    message: clean(message || '', 4000),
    isEnquiryOnly: true,
    placementOptIn: Boolean(placementOptIn) && !quote.hasUnconfirmedPlacementPolicy,
    quotedSummary: {
      pricingConfigured: quote.pricingConfigured,
      baseFee: quote.baseFee,
      placementRangeLabel: quote.placementRange ? `₹${quote.placementRange.min.toLocaleString('en-IN')}–₹${quote.placementRange.max.toLocaleString('en-IN')}` : '',
      payableTotal: quote.payableTotal,
    },
    status: 'New',
  })

  return respond(res, {
    _id: created._id,
    category: created.category,
    domain: created.domain,
    status: created.status,
    createdAt: created.createdAt,
  }, 201)
}

// ─── Student Controllers ─────────────────────────────────────────────────────

export async function studentEnrollments(req, res) {
  const [enrollments, applications, internshipEnrollments] = await Promise.all([
    ProgramEnrollment.find({ student: req.student._id }).populate('batch').sort({ createdAt: -1 }).lean(),
    ProgramApplication.find({ $or: [{ student: req.student._id }, { email: req.student.email }] }).populate('batch', 'name code startDate endDate classTiming offlineLocation').sort({ createdAt: -1 }).lean(),
    BatchEnrollment.find({ student: req.student._id }).populate('batch', 'name code domain startDate endDate duration mentor status').sort({ createdAt: -1 }).lean(),
  ])

  const unlockedOnlineBatchIds = enrollments
    .filter(item => item.learningMode === 'Online' && item.learningAccessStatus === 'UNLOCKED' && ['Enrolled', 'Completed'].includes(item.status) && item.batch?._id)
    .map(item => item.batch._id)

  const linkMap = new Map()
  if (unlockedOnlineBatchIds.length) {
    const withLinks = await ProgramBatch.find({ _id: { $in: unlockedOnlineBatchIds } }).select('+onlineClassLink').lean()
    for (const row of withLinks) linkMap.set(String(row._id), row.onlineClassLink || '')
  }

  const safeEnrollments = enrollments.map(item => {
    const unlocked = item.learningAccessStatus === 'UNLOCKED' && ['Enrolled', 'Completed'].includes(item.status)
    return {
      _id: item._id,
      category: item.category,
      programType: item.programType,
      learningMode: item.learningMode,
      domain: item.domain,
      duration: item.duration || item.batch?.duration || '',
      classSchedule: item.classSchedule || item.batch?.classTiming || '',
      trainerName: item.trainerName || item.batch?.trainer || '',
      offlineLocation: item.learningMode === 'Offline' ? (item.offlineLocation || item.batch?.offlineLocation || '') : '',
      onlineClassLink: item.learningMode === 'Online' && unlocked && item.batch?._id ? (linkMap.get(String(item.batch._id)) || '') : '',
      batch: item.batch ? publicBatchView(item.batch) : null,
      attendanceSummary: item.attendanceSummary || { attendedSessions: 0, totalSessions: 0, note: '' },
      status: item.status,
      paymentStatus: item.paymentStatus,
      learningAccessStatus: item.learningAccessStatus,
      placementStatus: item.placementStatus,
      placementOptIn: Boolean(item.placementOptIn),
      certificateStatus: item.certificateStatus,
      feeSnapshot: item.feeSnapshot || null,
      learningMaterials: unlocked ? (item.learningMaterials || []) : [],
      createdAt: item.createdAt,
    }
  })

  return respond(res, {
    programEnrollments: safeEnrollments,
    applications: applications.map(app => ({
      _id: app._id,
      category: app.category,
      programType: app.programType,
      learningMode: app.learningMode,
      domain: app.domain,
      status: app.status,
      isEnquiryOnly: app.isEnquiryOnly,
      createdAt: app.createdAt,
      batch: app.batch || null,
    })),
    onlineInternships: internshipEnrollments.map(item => ({
      _id: item._id,
      domain: item.domain || item.batch?.domain,
      status: item.status,
      paymentStatus: item.paymentStatus,
      learningAccessStatus: item.learningAccessStatus || 'LOCKED',
      batch: item.batch || null,
    })),
  })
}

export async function enrollProgram(req, res) {
  const { category, domain, batchId, placementOptIn } = req.body || {}
  if (!ENROLLABLE_PROGRAM_CATEGORIES.includes(category)) {
    throw problem('Online internships must enroll through the internship learning workflow.', 400)
  }
  const normalizedDomain = normalizeInternshipDomain(domain)
  if (!normalizedDomain) throw problem('Choose a valid domain.', 400)

  const { programs, siteConfig } = await loadMergedCatalogs()
  if (siteConfig.settings.programsEnabled === false) throw problem('Program enrollment is currently unavailable.', 403)

  const program = programs.find(item => item.category === category)
  if (!program || !program.published) throw problem('Selected program is unavailable.', 404)
  if (!program.admissionsOpen) throw problem('Admissions are currently closed for this program.', 403)

  const domainConfig = findDomainConfig(program, normalizedDomain)
  if (!domainConfig || !domainConfig.active || !domainConfig.published || !domainConfig.admissionsOpen) {
    throw problem('Admissions are not currently open for this specialization.', 403)
  }

  const existing = await ProgramEnrollment.findOne({
    student: req.student._id,
    category,
    domain: normalizedDomain,
    status: { $in: ['Pending Payment', 'Enrolled'] },
  }).lean()
  if (existing) throw problem('You are already enrolled or have a pending enrollment in this program.', 409)

  const quote = calculateProgramFee(program, {
    domain: normalizedDomain,
    includeOptionalPlacement: Boolean(placementOptIn),
  })

  if (category === 'offline_internship' && !quote.pricingConfigured) {
    throw problem('Offline internship pricing has not been approved yet. Submit an enquiry instead.', 409)
  }

  let reservedBatch = null
  if (batchId) {
    if (!id(batchId)) throw problem('Invalid batch selected.', 400)
    const candidate = await ProgramBatch.findOne({ _id: batchId, programCategory: category }).lean()
    if (!candidate || !sameInternshipDomain(candidate.domain, normalizedDomain)) {
      throw problem('Selected batch does not match this program and domain.', 400)
    }
    if (!batchAdmissionOpen(candidate)) {
      throw problem('Selected batch is full or not open for admission.', 409)
    }
    const updatedBatch = await ProgramBatch.findOneAndUpdate(
      { _id: candidate._id, active: true, status: { $in: ['Upcoming', 'Active'] }, $expr: { $lt: ['$enrollmentCount', '$maxSeats'] } },
      { $inc: { enrollmentCount: 1 } },
      { returnDocument: 'after' }
    ).lean()
    if (!updatedBatch) throw problem('Selected batch is now full.', 409)
    reservedBatch = updatedBatch
  }

  try {
    const placementStatus = !program.placement?.enabled
      ? 'Not Applicable'
      : quote.hasUnconfirmedPlacementPolicy
        ? 'Pending Policy Confirmation'
        : (placementOptIn || program.placement?.policy === 'mandatory')
          ? 'Enrolled'
          : 'Opted Out'

    const [created] = await ProgramEnrollment.create([{
      student: req.student._id,
      category,
      programType: program.programType,
      learningMode: program.learningMode,
      domain: normalizedDomain,
      batch: reservedBatch?._id,
      duration: domainConfig.duration || program.duration || '',
      classSchedule: reservedBatch?.classTiming || '',
      trainerName: reservedBatch?.trainer || '',
      offlineLocation: program.learningMode === 'Offline' ? (reservedBatch?.offlineLocation || '') : '',
      status: 'Pending Payment',
      paymentStatus: quote.pricingConfigured ? 'Not Paid' : 'Not Applicable',
      learningAccessStatus: 'LOCKED',
      placementStatus,
      placementOptIn: Boolean(placementOptIn) && !quote.hasUnconfirmedPlacementPolicy,
      feeSnapshot: {
        baseFee: quote.baseFee ?? 0,
        modeFee: quote.modeFee ?? 0,
        placementFee: quote.placementFee ?? 0,
        discountAmount: quote.discountAmount ?? 0,
        taxAmount: quote.taxAmount ?? 0,
        totalPayablePaise: quote.payablePaise ?? 0,
        currency: 'INR',
      },
    }])
    return respond(res, created, 201)
  } catch (err) {
    if (reservedBatch) {
      await ProgramBatch.updateOne({ _id: reservedBatch._id, enrollmentCount: { $gt: 0 } }, { $inc: { enrollmentCount: -1 } })
    }
    if (err?.code === 11000) throw problem('You already have an active enrollment in this program.', 409)
    throw err
  }
}

export async function createProgramTestOrder(req, res) {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(req.hostname)) {
    throw problem('Test checkout is available only on localhost.', 403)
  }
  const { key } = testCredentials()
  const { enrollmentId } = req.body || {}
  if (!id(enrollmentId)) throw problem('Invalid program enrollment.', 400)

  const enrollment = await ProgramEnrollment.findOne({ _id: enrollmentId, student: req.student._id }).lean()
  if (!enrollment) throw problem('Enrollment not found.', 404)
  if (['Paid', 'Admin Verified', 'Free Approved'].includes(enrollment.paymentStatus)) {
    throw problem('This program enrollment is already paid or approved.', 409)
  }

  const { programs } = await loadMergedCatalogs()
  const program = programs.find(item => item.category === enrollment.category)
  if (!program?.published || !program.admissionsOpen || !program.paymentsEnabled || program.enquiryOnly) {
    throw problem('Online payment is not enabled for this program.', 403)
  }

  const quote = calculateProgramFee(program, {
    domain: enrollment.domain,
    includeOptionalPlacement: enrollment.placementOptIn,
  })
  if (!quote.pricingConfigured || quote.hasUnconfirmedPlacementPolicy || !quote.payableNowAllowed) {
    throw problem('Online payment is unavailable until pricing and policy are confirmed.', 409)
  }

  const amount = paise(quote.payableTotal)
  if (enrollment.testPayment?.orderId) {
    return respond(res, {
      enrollmentId: String(enrollment._id),
      orderId: enrollment.testPayment.orderId,
      amount: enrollment.testPayment.amount,
      currency: 'INR',
      key,
      mode: 'test',
    })
  }

  const reserved = await ProgramEnrollment.findOneAndUpdate(
    {
      _id: enrollment._id,
      student: req.student._id,
      paymentStatus: { $in: ['Not Paid', 'Pending'] },
      'testPayment.status': { $exists: false },
    },
    { $set: { testPayment: { status: 'Creating', amount, currency: 'INR' } } },
    { returnDocument: 'after' }
  )
  if (!reserved) throw problem('Order creation is already in progress. Refresh shortly.', 409)

  const order = await razorpay('orders', {
    amount,
    currency: 'INR',
    receipt: `prog_${enrollment._id}`,
    notes: { purpose: 'program_test', enrollment: String(enrollment._id), category: enrollment.category },
  })
  if (!/^order_[a-zA-Z0-9]+$/.test(order.id) || order.amount !== amount || order.currency !== 'INR') {
    throw problem('Unexpected payment order response.', 502)
  }

  const updated = await ProgramEnrollment.findOneAndUpdate(
    { _id: enrollment._id, 'testPayment.status': 'Creating' },
    { $set: { 'testPayment.orderId': order.id, 'testPayment.status': 'Pending', paymentStatus: 'Pending' } },
    { returnDocument: 'after' }
  ).lean()
  if (!updated) throw problem('Order needs administrator review.', 409)

  return respond(res, {
    enrollmentId: String(updated._id),
    orderId: order.id,
    amount,
    currency: 'INR',
    key,
    mode: 'test',
  })
}

export async function verifyProgramTestOrder(req, res) {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(req.hostname)) {
    throw problem('Test checkout is available only on localhost.', 403)
  }
  testCredentials()

  const orderId = req.body?.razorpay_order_id
  if (typeof orderId !== 'string' || !/^order_[a-zA-Z0-9]+$/.test(orderId)) {
    throw problem('Invalid payment order.')
  }
  const enrollment = await ProgramEnrollment.findOne({
    student: req.student._id,
    'testPayment.orderId': orderId,
  }).lean()
  if (!enrollment) throw problem('Payment order not found.', 404)

  const paymentId = await verifiedPayment(enrollment.testPayment, req.body)
  if (enrollment.testPayment.status === 'Paid' && enrollment.testPayment.paymentId !== paymentId) {
    throw problem('This order was already verified with another payment.', 409)
  }

  const saved = await ProgramEnrollment.updateOne(
    { _id: enrollment._id, 'testPayment.orderId': orderId, 'testPayment.status': { $ne: 'Paid' } },
    {
      $set: {
        'testPayment.status': 'Paid',
        'testPayment.paymentId': paymentId,
        'testPayment.verifiedAt': new Date(),
        status: 'Enrolled',
        paymentStatus: 'Paid',
        learningAccessStatus: 'UNLOCKED',
      },
      $push: {
        accessEvents: {
          action: 'TEST_PAYMENT_VERIFIED',
          accessSource: 'RAZORPAY_TEST',
          amountPaise: enrollment.testPayment.amount,
          reason: `Test order ${orderId} verified`,
          occurredAt: new Date(),
        },
      },
    }
  )
  if (!saved.modifiedCount) {
    const current = await ProgramEnrollment.findById(enrollment._id).lean()
    if (current?.testPayment?.status !== 'Paid' || current.testPayment.paymentId !== paymentId) {
      throw problem('Order verification conflict.', 409)
    }
  }
  return respond(res, { status: 'Paid', mode: 'test', learningAccessStatus: 'UNLOCKED' })
}

// ─── Admin Controllers ───────────────────────────────────────────────────────

export async function adminOverview(_req, res) {
  const [{ programs }, batches, applications, enrollments] = await Promise.all([
    loadMergedCatalogs(),
    ProgramBatch.find().select('+onlineClassLink').sort({ startDate: -1 }).limit(300).lean(),
    ProgramApplication.find().populate('batch', 'name code').sort({ createdAt: -1 }).limit(500).lean(),
    ProgramEnrollment.find().populate('student', 'studentId fullName email phone college').populate('batch', 'name code classTiming trainer offlineLocation').sort({ createdAt: -1 }).limit(500).lean(),
  ])
  return respond(res, { programs, batches, applications, enrollments })
}

export async function updateProgramConfig(req, res) {
  const { category } = req.params
  if (!PROGRAM_CATEGORY_KEYS.includes(category)) return fail(res, 'Unknown program category.', 404)

  const body = req.body || {}
  const baseTemplate = DEFAULT_PROGRAM_TEMPLATES[category]
  const current = (await ProgramCatalog.findOne({ category }).lean()) || baseTemplate

  if (category === 'online_internship') {
    // Keep InternshipDomain as the single source of truth for prices & applications; only allow informational/benefit metadata updates here.
    const next = {
      name: clean(body.name ?? current.name, 120) || 'Online Internship',
      headline: clean(body.headline ?? current.headline, 300),
      description: clean(body.description ?? current.description, 3000),
      duration: clean(body.duration ?? current.duration, 80),
      eligibility: clean(body.eligibility ?? current.eligibility, 1000),
      certificationInfo: clean(body.certificationInfo ?? current.certificationInfo, 1000),
      syllabus: body.syllabus ? cleanStringList(body.syllabus) : current.syllabus,
      learningOutcomes: body.learningOutcomes ? cleanStringList(body.learningOutcomes) : current.learningOutcomes,
      benefits: Array.isArray(body.benefits)
        ? body.benefits.slice(0, 8).map(b => ({
            key: clean(b.key || 'benefit', 60),
            title: clean(b.title || '', 120),
            description: clean(b.description || '', 500),
            enabled: Boolean(b.enabled),
          })).filter(b => b.title)
        : current.benefits,
    }
    const saved = await ProgramCatalog.findOneAndUpdate(
      { category },
      { $set: { ...baseTemplate, ...next, category, baseFee: null } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    ).lean()
    await AdminActivity.create({ action: 'update_program_metadata', target: category })
    return respond(res, saved)
  }

  const parseFee = (val, nullable = false) => {
    if (nullable && (val === null || val === '')) return null
    const num = Number(val)
    if (!Number.isFinite(num) || num < 0 || num > 5000000) return NaN
    return Math.round(num * 100) / 100
  }

  const baseFee = 'baseFee' in body ? parseFee(body.baseFee, category === 'offline_internship') : current.baseFee
  if (Number.isNaN(baseFee)) return fail(res, 'Enter a valid non-negative base fee.')

  const modeFee = 'modeFee' in body ? parseFee(body.modeFee) : (current.modeFee ?? 0)
  const discountAmount = 'discountAmount' in body ? parseFee(body.discountAmount) : (current.discountAmount ?? 0)
  const taxPercent = 'taxPercent' in body ? Number(body.taxPercent) : (current.taxPercent ?? 0)
  if ([modeFee, discountAmount].some(Number.isNaN) || !Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
    return fail(res, 'Invalid mode fee, discount, or tax percentage (0–100).')
  }

  if (body.imageUrl && !validateUrl(body.imageUrl)) {
    return fail(res, 'Program image URL must use http(s).')
  }

  const placementInput = body.placement || current.placement || {}
  const placementFee = parseFee(placementInput.fee ?? null, true)
  const minFee = parseFee(placementInput.minFee ?? 0)
  const maxFee = parseFee(placementInput.maxFee ?? 0)
  if (Number.isNaN(placementFee) || Number.isNaN(minFee) || Number.isNaN(maxFee) || maxFee < minFee) {
    return fail(res, 'Invalid placement fee or fee range.')
  }
  if (placementInput.policy && !PLACEMENT_POLICIES.includes(placementInput.policy)) {
    return fail(res, 'Invalid placement policy.')
  }
  if (placementInput.paymentTiming && !PLACEMENT_PAYMENT_TIMINGS.includes(placementInput.paymentTiming)) {
    return fail(res, 'Invalid placement payment timing.')
  }

  let domainConfigs = current.domainConfigs || baseTemplate.domainConfigs
  if (Array.isArray(body.domainConfigs)) {
    domainConfigs = studentDomains.map(domainName => {
      const incoming = body.domainConfigs.find(item => sameInternshipDomain(item.domain, domainName)) || {}
      const priceVal = incoming.price === null || incoming.price === '' || incoming.price === undefined
        ? null
        : parseFee(incoming.price, true)
      if (Number.isNaN(priceVal)) throw problem(`Invalid domain price for ${domainName}.`, 400)
      return {
        domain: domainName,
        active: incoming.active !== false,
        published: Boolean(incoming.published),
        admissionsOpen: Boolean(incoming.admissionsOpen),
        price: priceVal,
        duration: clean(incoming.duration || '', 80),
        description: clean(incoming.description || '', 2000),
        syllabus: cleanStringList(incoming.syllabus || []),
      }
    })
  }

  const paymentsEnabled = Boolean('paymentsEnabled' in body ? body.paymentsEnabled : current.paymentsEnabled)
  if (category === 'offline_internship' && paymentsEnabled && baseFee === null) {
    return fail(res, 'Configure an approved Offline Internship price before enabling payments.')
  }
  if (paymentsEnabled && placementInput.enabled && placementInput.policy === 'pending_confirmation') {
    return fail(res, 'Confirm the placement fee policy before enabling online payment collection.')
  }

  const updateDoc = {
    category,
    name: clean(body.name ?? current.name, 120) || baseTemplate.name,
    programType: baseTemplate.programType,
    learningMode: baseTemplate.learningMode,
    headline: clean(body.headline ?? current.headline, 300),
    description: clean(body.description ?? current.description, 3000),
    imageUrl: clean(body.imageUrl ?? current.imageUrl ?? '', 2000),
    duration: clean(body.duration ?? current.duration, 80),
    eligibility: clean(body.eligibility ?? current.eligibility, 1000),
    certificationInfo: clean(body.certificationInfo ?? current.certificationInfo, 1000),
    syllabus: body.syllabus ? cleanStringList(body.syllabus) : current.syllabus,
    learningOutcomes: body.learningOutcomes ? cleanStringList(body.learningOutcomes) : current.learningOutcomes,
    benefits: Array.isArray(body.benefits)
      ? body.benefits.slice(0, 8).map(b => ({
          key: clean(b.key || 'benefit', 60),
          title: clean(b.title || '', 120),
          description: clean(b.description || '', 500),
          enabled: Boolean(b.enabled),
        })).filter(b => b.title)
      : current.benefits,
    baseFee,
    modeFee,
    discountAmount,
    taxPercent,
    placement: {
      enabled: Boolean(placementInput.enabled),
      fee: placementFee,
      minFee,
      maxFee,
      policy: placementInput.policy || 'not_applicable',
      paymentTiming: placementInput.paymentTiming || 'not_applicable',
      eligibility: clean(placementInput.eligibility || '', 1000),
      resumePrep: Boolean(placementInput.resumePrep),
      mockInterviews: Boolean(placementInput.mockInterviews),
      interviewPrep: Boolean(placementInput.interviewPrep),
      jobGuidance: Boolean(placementInput.jobGuidance),
      note: clean(placementInput.note || '', 1000),
    },
    domainConfigs,
    published: 'published' in body ? Boolean(body.published) : Boolean(current.published),
    admissionsOpen: 'admissionsOpen' in body ? Boolean(body.admissionsOpen) : Boolean(current.admissionsOpen),
    onlineEnrollmentEnabled: 'onlineEnrollmentEnabled' in body ? Boolean(body.onlineEnrollmentEnabled) : Boolean(current.onlineEnrollmentEnabled),
    offlineEnrollmentEnabled: 'offlineEnrollmentEnabled' in body ? Boolean(body.offlineEnrollmentEnabled) : Boolean(current.offlineEnrollmentEnabled),
    paymentsEnabled,
    enquiryOnly: 'enquiryOnly' in body ? Boolean(body.enquiryOnly) : Boolean(current.enquiryOnly),
  }

  const saved = await ProgramCatalog.findOneAndUpdate(
    { category },
    { $set: updateDoc },
    { upsert: true, returnDocument: 'after', runValidators: true }
  ).lean()

  await AdminActivity.create({ action: 'update_program_config', target: category })
  return respond(res, saved)
}

export async function saveProgramBatch(req, res) {
  const current = req.params.id ? await ProgramBatch.findById(req.params.id).select('+onlineClassLink') : new ProgramBatch()
  if (!current) throw problem('Program batch not found.', 404)
  if (!current.isNew && current.status === 'Completed') {
    throw problem('Completed batches are preserved as historical records.', 409)
  }

  const body = req.body || {}
  const fields = [
    'programCategory', 'domain', 'name', 'code', 'startDate', 'endDate',
    'classTiming', 'duration', 'trainer', 'maxSeats', 'admissionOpenDate',
    'admissionCloseDate', 'onlineClassLink', 'offlineLocation', 'status', 'active',
  ]
  const next = { ...current.toObject(), ...Object.fromEntries(fields.filter(k => k in body).map(k => [k, body[k]])) }

  if (!PROGRAM_CATEGORY_KEYS.includes(next.programCategory)) throw problem('Choose a valid program category.')
  const normalizedDomain = normalizeInternshipDomain(next.domain)
  if (!normalizedDomain) throw problem('Choose a valid specialization domain.')
  next.domain = normalizedDomain

  if (!next.name?.trim() || !next.trainer?.trim() || !/^[A-Za-z0-9_-]{3,40}$/.test(String(next.code || '').trim())) {
    throw problem('Enter batch name, trainer, and a 3–40 character alphanumeric code.')
  }
  next.code = String(next.code).trim().toUpperCase()

  const maxSeats = Number(next.maxSeats)
  if (!Number.isInteger(maxSeats) || maxSeats < Math.max(1, current.enrollmentCount || 0) || maxSeats > 10000) {
    throw problem('Maximum seats must accommodate existing enrolled students (1–10000).')
  }
  next.maxSeats = maxSeats

  if (!PROGRAM_BATCH_STATUSES.includes(next.status) || typeof Boolean(next.active) !== 'boolean') {
    throw problem('Invalid batch status.')
  }
  if (!Number.isFinite(Date.parse(next.startDate)) || !Number.isFinite(Date.parse(next.endDate)) || new Date(next.endDate) <= new Date(next.startDate)) {
    throw problem('End date must be after start date.')
  }
  if (next.onlineClassLink && !validateUrl(next.onlineClassLink)) {
    throw problem('Online class link must use http(s).')
  }

  current.set({
    programCategory: next.programCategory,
    domain: next.domain,
    name: clean(next.name, 160),
    code: next.code,
    startDate: new Date(next.startDate),
    endDate: new Date(next.endDate),
    classTiming: clean(next.classTiming || '', 120),
    duration: clean(next.duration || '', 80),
    trainer: clean(next.trainer, 120),
    maxSeats: next.maxSeats,
    admissionOpenDate: next.admissionOpenDate ? new Date(next.admissionOpenDate) : undefined,
    admissionCloseDate: next.admissionCloseDate ? new Date(next.admissionCloseDate) : undefined,
    onlineClassLink: clean(next.onlineClassLink || '', 2000),
    offlineLocation: clean(next.offlineLocation || '', 500),
    status: next.status,
    active: Boolean(next.active),
  })

  await current.save()
  await AdminActivity.create({ action: req.params.id ? 'update_program_batch' : 'create_program_batch', target: current.code })
  return respond(res, current, req.params.id ? 200 : 201)
}

export async function deleteProgramBatch(req, res) {
  const batch = await ProgramBatch.findById(req.params.id)
  if (!batch) throw problem('Program batch not found.', 404)
  if (batch.status !== 'Draft' || (batch.enrollmentCount ?? 0) > 0 || await ProgramEnrollment.exists({ batch: batch._id })) {
    throw problem('Only unused draft batches can be deleted.', 409)
  }
  await ProgramBatch.deleteOne({ _id: batch._id, status: 'Draft', enrollmentCount: 0 })
  return respond(res, { deleted: true })
}

export async function decideProgramApplication(req, res) {
  const app = await ProgramApplication.findById(req.params.id)
  if (!app) throw problem('Application not found.', 404)
  const { status, adminNote, batchId } = req.body || {}
  if (status && !PROGRAM_APPLICATION_STATUSES.includes(status)) throw problem('Invalid application status.')

  if (batchId) {
    if (!id(batchId)) throw problem('Invalid batch ID.')
    const batch = await ProgramBatch.findOne({ _id: batchId, programCategory: app.category }).lean()
    if (!batch || !sameInternshipDomain(batch.domain, app.domain)) {
      throw problem('Batch does not match application category/domain.')
    }
    app.batch = batch._id
  }
  if (status) app.status = status
  if (typeof adminNote === 'string') app.adminNote = clean(adminNote, 1000)

  // If approved/enrolled and application belongs to a student account, optionally provision ProgramEnrollment
  if (app.student && status === 'Enrolled') {
    const existing = await ProgramEnrollment.findOne({
      student: app.student,
      category: app.category,
      domain: app.domain,
      status: { $in: ['Pending Payment', 'Enrolled'] },
    }).lean()
    if (!existing) {
      let reservedBatch = null
      if (app.batch) {
        reservedBatch = await ProgramBatch.findOneAndUpdate(
          { _id: app.batch, $expr: { $lt: ['$enrollmentCount', '$maxSeats'] } },
          { $inc: { enrollmentCount: 1 } },
          { returnDocument: 'after' }
        ).lean()
        if (!reservedBatch) throw problem('Assigned batch has reached full capacity.', 409)
      }
      await ProgramEnrollment.create({
        student: app.student,
        category: app.category,
        programType: app.programType,
        learningMode: app.learningMode,
        domain: app.domain,
        batch: reservedBatch?._id,
        application: app._id,
        duration: reservedBatch?.duration || '',
        classSchedule: reservedBatch?.classTiming || '',
        trainerName: reservedBatch?.trainer || '',
        offlineLocation: app.learningMode === 'Offline' ? (reservedBatch?.offlineLocation || '') : '',
        status: 'Pending Payment',
        paymentStatus: 'Not Paid',
        learningAccessStatus: 'LOCKED',
        placementOptIn: Boolean(app.placementOptIn),
      })
    }
  }

  await app.save()
  await AdminActivity.create({ action: 'decide_program_application', target: `${app.category}:${app.status}` })
  return respond(res, app)
}

export async function updateProgramEnrollment(req, res) {
  const enrollment = await ProgramEnrollment.findById(req.params.id)
  if (!enrollment) throw problem('Program enrollment not found.', 404)

  const body = req.body || {}
  if (body.status) {
    if (!PROGRAM_ENROLLMENT_STATUSES.includes(body.status)) throw problem('Invalid enrollment status.')
    enrollment.status = body.status
  }
  if (body.placementStatus) {
    enrollment.placementStatus = clean(body.placementStatus, 80)
  }
  if (body.certificateStatus && ['Pending', 'Eligible', 'Issued'].includes(body.certificateStatus)) {
    enrollment.certificateStatus = body.certificateStatus
  }
  if (typeof body.trainerName === 'string') enrollment.trainerName = clean(body.trainerName, 120)
  if (typeof body.classSchedule === 'string') enrollment.classSchedule = clean(body.classSchedule, 200)
  if (typeof body.offlineLocation === 'string') enrollment.offlineLocation = clean(body.offlineLocation, 500)
  if (body.attendanceSummary && typeof body.attendanceSummary === 'object') {
    const attended = Number(body.attendanceSummary.attendedSessions ?? enrollment.attendanceSummary?.attendedSessions ?? 0)
    const total = Number(body.attendanceSummary.totalSessions ?? enrollment.attendanceSummary?.totalSessions ?? 0)
    if (Number.isInteger(attended) && Number.isInteger(total) && attended >= 0 && total >= attended) {
      enrollment.attendanceSummary = {
        attendedSessions: attended,
        totalSessions: total,
        note: clean(body.attendanceSummary.note || '', 300),
      }
    }
  }
  if (Array.isArray(body.learningMaterials)) {
    enrollment.learningMaterials = body.learningMaterials.slice(0, 30).map(item => ({
      title: clean(item.title || '', 160),
      type: ['Document', 'Video', 'Repository', 'Assignment'].includes(item.type) ? item.type : 'Document',
      url: validateUrl(item.url) ? clean(item.url || '', 2000) : '',
    })).filter(item => item.title)
  }

  if (body.batchId && String(body.batchId) !== String(enrollment.batch || '')) {
    if (!id(body.batchId)) throw problem('Invalid batch ID.')
    const nextBatch = await ProgramBatch.findOneAndUpdate(
      { _id: body.batchId, programCategory: enrollment.category, domain: enrollment.domain, active: true, status: { $in: ['Upcoming', 'Active'] }, $expr: { $lt: ['$enrollmentCount', '$maxSeats'] } },
      { $inc: { enrollmentCount: 1 } },
      { returnDocument: 'after' }
    ).lean()
    if (!nextBatch) throw problem('Target batch is unavailable or full.', 409)
    if (enrollment.batch) {
      await ProgramBatch.updateOne({ _id: enrollment.batch, enrollmentCount: { $gt: 0 } }, { $inc: { enrollmentCount: -1 } })
    }
    enrollment.batch = nextBatch._id
    enrollment.classSchedule = nextBatch.classTiming || enrollment.classSchedule
    enrollment.trainerName = nextBatch.trainer || enrollment.trainerName
    if (enrollment.learningMode === 'Offline') {
      enrollment.offlineLocation = nextBatch.offlineLocation || enrollment.offlineLocation
    }
  }

  await enrollment.save()
  await AdminActivity.create({ action: 'update_program_enrollment', target: String(enrollment._id) })
  return respond(res, enrollment)
}

export async function programSpecialAccess(req, res) {
  const adminId = req.admin?.id || req.admin?._id
  if (!adminId) throw problem('Administrator identity required.', 403)
  const enrollment = await ProgramEnrollment.findById(req.params.id)
  if (!enrollment) throw problem('Program enrollment not found.', 404)

  const { action, amountRupees, method, transactionReference, paymentDate, reason, internalNote, idempotencyKey, grantId } = req.body || {}
  const cleanKey = typeof idempotencyKey === 'string' && idempotencyKey.trim() ? idempotencyKey.trim().slice(0, 80) : ''

  if (action === 'grant_free') {
    if (!cleanKey) throw problem('Idempotency key is required.')
    if (enrollment.adminAccessGrants?.some(g => g.idempotencyKey === cleanKey)) {
      return respond(res, { duplicate: true, enrollment })
    }
    enrollment.adminAccessGrants = enrollment.adminAccessGrants || []
    enrollment.accessEvents = enrollment.accessEvents || []
    enrollment.adminAccessGrants.push({
      accessSource: 'ADMIN_FREE_ACCESS',
      active: true,
      paymentStatus: 'Free Approved',
      approvedBy: adminId,
      approvedAt: new Date(),
      reason: clean(reason || 'Admin approved free access', 500),
      idempotencyKey: cleanKey,
    })
    enrollment.accessEvents.push({
      action: 'FREE_ACCESS_GRANTED',
      accessSource: 'ADMIN_FREE_ACCESS',
      admin: adminId,
      reason: clean(reason || 'Admin approved free access', 500),
      occurredAt: new Date(),
    })
    enrollment.status = 'Enrolled'
    enrollment.paymentStatus = 'Free Approved'
    enrollment.learningAccessStatus = 'UNLOCKED'
    await enrollment.save()
    await AdminActivity.create({ action: 'program_free_access', target: String(enrollment._id) })
    return respond(res, { enrollment })
  }

  if (action === 'confirm_offline_payment') {
    if (!cleanKey) throw problem('Idempotency key is required.')
    if (enrollment.offlinePayments?.some(p => p.idempotencyKey === cleanKey)) {
      return respond(res, { duplicate: true, enrollment })
    }
    const rupeesVal = Number(amountRupees)
    const amountPaise = Math.round(rupeesVal * 100)
    if (!Number.isFinite(rupeesVal) || !Number.isSafeInteger(amountPaise) || amountPaise < 100 || amountPaise > 500000000) {
      throw problem('Enter a valid amount of at least ₹1.')
    }
    if (!['UPI', 'Bank Transfer', 'Cash'].includes(method)) throw problem('Choose UPI, Bank Transfer, or Cash.')
    if (method !== 'Cash' && !String(transactionReference || '').trim()) throw problem('Transaction reference is required for UPI/Bank Transfer.')
    const paidDate = paymentDate ? new Date(paymentDate) : new Date()
    if (Number.isNaN(paidDate.getTime())) throw problem('Invalid payment date.')

    enrollment.offlinePayments = enrollment.offlinePayments || []
    enrollment.adminAccessGrants = enrollment.adminAccessGrants || []
    enrollment.accessEvents = enrollment.accessEvents || []

    enrollment.offlinePayments.push({
      accessSource: 'ADMIN_OFFLINE_PAYMENT',
      status: 'Admin Verified',
      amountPaise,
      currency: 'INR',
      method,
      transactionReference: clean(transactionReference || '', 160),
      paymentDate: paidDate,
      approvedBy: adminId,
      approvedAdminEmail: req.admin.email || 'admin',
      confirmedAt: new Date(),
      idempotencyKey: cleanKey,
      internalNote: clean(internalNote || '', 1000),
    })
    enrollment.adminAccessGrants.push({
      accessSource: 'ADMIN_OFFLINE_PAYMENT',
      active: true,
      amountPaise,
      method,
      transactionReference: clean(transactionReference || '', 160),
      paymentDate: paidDate,
      paymentStatus: 'Admin Verified',
      approvedBy: adminId,
      approvedAt: new Date(),
      confirmedBy: adminId,
      confirmedAt: new Date(),
      reason: clean(reason || 'Offline payment confirmed by Admin', 500),
      idempotencyKey: cleanKey,
    })
    enrollment.accessEvents.push({
      action: 'OFFLINE_PAYMENT_CONFIRMED',
      accessSource: 'ADMIN_OFFLINE_PAYMENT',
      admin: adminId,
      amountPaise,
      reason: clean(reason || `Offline ${method} confirmed`, 500),
      occurredAt: new Date(),
    })
    enrollment.status = 'Enrolled'
    enrollment.paymentStatus = 'Admin Verified'
    enrollment.learningAccessStatus = 'UNLOCKED'
    await enrollment.save()
    await AdminActivity.create({ action: 'program_offline_payment', target: String(enrollment._id) })
    return respond(res, { enrollment })
  }

  if (action === 'save_custom') {
    if (!cleanKey) throw problem('Idempotency key is required.')
    if (enrollment.adminAccessGrants?.some(g => g.idempotencyKey === cleanKey)) {
      return respond(res, { duplicate: true, enrollment })
    }
    const rupeesVal = Number(amountRupees)
    const agreedAmountPaise = Math.round(rupeesVal * 100)
    if (!Number.isFinite(rupeesVal) || !Number.isSafeInteger(agreedAmountPaise) || agreedAmountPaise < 100) {
      throw problem('Enter a valid custom amount of at least ₹1.')
    }
    enrollment.adminAccessGrants = enrollment.adminAccessGrants || []
    enrollment.accessEvents = enrollment.accessEvents || []
    enrollment.adminAccessGrants.push({
      accessSource: 'ADMIN_CUSTOM_PAYMENT',
      active: false,
      agreedAmountPaise,
      paymentStatus: 'Pending',
      approvedBy: adminId,
      approvedAt: new Date(),
      reason: clean(reason || 'Pending custom payment agreement', 500),
      idempotencyKey: cleanKey,
    })
    enrollment.accessEvents.push({
      action: 'CUSTOM_PAYMENT_AGREEMENT_SAVED',
      accessSource: 'ADMIN_CUSTOM_PAYMENT',
      admin: adminId,
      amountPaise: agreedAmountPaise,
      reason: clean(reason || 'Custom agreement saved (access locked until confirmed)', 500),
      occurredAt: new Date(),
    })
    await enrollment.save()
    return respond(res, { enrollment })
  }

  if (action === 'confirm_custom') {
    const grant = (enrollment.adminAccessGrants || []).find(g => String(g._id) === String(grantId) && g.accessSource === 'ADMIN_CUSTOM_PAYMENT')
    if (!grant) throw problem('Pending custom agreement not found.', 404)
    if (grant.paymentStatus === 'Admin Verified' && grant.active) return respond(res, { duplicate: true, enrollment })
    if (!['UPI', 'Bank Transfer', 'Cash'].includes(method)) throw problem('Choose UPI, Bank Transfer, or Cash.')
    if (method !== 'Cash' && !String(transactionReference || '').trim()) throw problem('Transaction reference is required.')
    const receivedPaise = Math.round(Number(amountRupees || grant.agreedAmountPaise / 100) * 100)
    if (!Number.isSafeInteger(receivedPaise) || receivedPaise < 100) throw problem('Invalid received amount.')

    grant.active = true
    grant.amountPaise = receivedPaise
    grant.method = method
    grant.transactionReference = clean(transactionReference || '', 160)
    grant.paymentDate = paymentDate ? new Date(paymentDate) : new Date()
    grant.paymentStatus = 'Admin Verified'
    grant.confirmedBy = adminId
    grant.confirmedAt = new Date()

    enrollment.accessEvents = enrollment.accessEvents || []
    enrollment.accessEvents.push({
      action: 'CUSTOM_PAYMENT_CONFIRMED',
      accessSource: 'ADMIN_CUSTOM_PAYMENT',
      admin: adminId,
      amountPaise: receivedPaise,
      reason: `Custom ${method} payment confirmed`,
      occurredAt: new Date(),
    })
    enrollment.status = 'Enrolled'
    enrollment.paymentStatus = 'Admin Verified'
    enrollment.learningAccessStatus = 'UNLOCKED'
    await enrollment.save()
    return respond(res, { enrollment })
  }

  if (action === 'revoke_grant') {
    const grant = (enrollment.adminAccessGrants || []).find(g => String(g._id) === String(grantId) && g.active)
    if (!grant) throw problem('Active admin grant not found.', 404)
    grant.active = false
    grant.revokedBy = adminId
    grant.revokedAt = new Date()
    grant.revokeReason = clean(reason || 'Revoked by Admin', 500)

    enrollment.accessEvents = enrollment.accessEvents || []
    enrollment.accessEvents.push({
      action: 'ACCESS_REVOKED',
      accessSource: grant.accessSource,
      admin: adminId,
      reason: grant.revokeReason,
      occurredAt: new Date(),
    })

    const stillHasActiveGrant = enrollment.adminAccessGrants.some(g => g.active)
    const hasVerifiedTest = enrollment.testPayment?.status === 'Paid'
    if (!stillHasActiveGrant && !hasVerifiedTest) {
      enrollment.learningAccessStatus = 'LOCKED'
      enrollment.paymentStatus = 'Not Paid'
    }
    await enrollment.save()
    await AdminActivity.create({ action: 'program_access_revoked', target: String(enrollment._id) })
    return respond(res, { enrollment })
  }

  throw problem('Unsupported special access action.', 400)
}

export async function exportProgramRecords(req, res) {
  const type = req.query.type === 'applications' ? 'applications' : 'enrollments'
  const category = PROGRAM_CATEGORY_KEYS.includes(req.query.category) ? req.query.category : ''
  const filter = category ? { category } : {}

  if (type === 'applications') {
    const rows = await ProgramApplication.find(filter).populate('batch', 'code name').sort({ createdAt: -1 }).limit(1000).lean()
    const header = ['Application ID', 'Category', 'Type', 'Mode', 'Domain', 'Student Name', 'Email', 'Phone', 'Status', 'Batch', 'Created At'].map(csvCell).join(',')
    const lines = rows.map(row => [
      row._id, row.category, row.programType, row.learningMode, row.domain,
      row.studentName, row.email, row.phoneInternational || row.phone || '',
      row.status, row.batch?.code || '', row.createdAt ? new Date(row.createdAt).toISOString() : '',
    ].map(csvCell).join(','))
    res.set('Content-Type', 'text/csv; charset=utf-8')
    res.set('Content-Disposition', 'attachment; filename="program-applications.csv"')
    return res.send([header, ...lines].join('\r\n'))
  }

  const rows = await ProgramEnrollment.find(filter).populate('student', 'studentId fullName email phone').populate('batch', 'code name').sort({ createdAt: -1 }).limit(1000).lean()
  const header = ['Enrollment ID', 'Student ID', 'Student Name', 'Email', 'Category', 'Mode', 'Domain', 'Batch', 'Status', 'Payment Status', 'Learning Access', 'Placement Status', 'Created At'].map(csvCell).join(',')
  const lines = rows.map(row => [
    row._id, row.student?.studentId || '', row.student?.fullName || '', row.student?.email || '',
    row.category, row.learningMode, row.domain, row.batch?.code || '',
    row.status, row.paymentStatus, row.learningAccessStatus, row.placementStatus,
    row.createdAt ? new Date(row.createdAt).toISOString() : '',
  ].map(csvCell).join(','))
  res.set('Content-Type', 'text/csv; charset=utf-8')
  res.set('Content-Disposition', 'attachment; filename="program-enrollments.csv"')
  return res.send([header, ...lines].join('\r\n'))
}
