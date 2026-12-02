import { normalizeInternshipDomain } from './internship-domain.js'
import { studentDomains } from './student.js'

export const PROGRAM_CATEGORY_KEYS = [
  'online_course',
  'offline_course',
  'online_internship',
  'offline_internship',
]

export const PROGRAM_CATEGORIES = {
  online_course: {
    key: 'online_course',
    label: 'Online Course',
    programType: 'Course',
    learningMode: 'Online',
  },
  offline_course: {
    key: 'offline_course',
    label: 'Offline Course',
    programType: 'Course',
    learningMode: 'Offline',
  },
  online_internship: {
    key: 'online_internship',
    label: 'Online Internship',
    programType: 'Internship',
    learningMode: 'Online',
  },
  offline_internship: {
    key: 'offline_internship',
    label: 'Offline Internship',
    programType: 'Internship',
    learningMode: 'Offline',
  },
}

export const PROGRAM_TYPES = ['Course', 'Internship']
export const LEARNING_MODES = ['Online', 'Offline']
export const PLACEMENT_POLICIES = [
  'not_applicable',
  'pending_confirmation',
  'optional',
  'mandatory',
  'post_employment',
]
export const PLACEMENT_PAYMENT_TIMINGS = [
  'not_applicable',
  'pending_confirmation',
  'with_admission',
  'installment',
  'after_placement',
]
export const PROGRAM_APPLICATION_STATUSES = [
  'New',
  'Reviewed',
  'Approved',
  'Enrolled',
  'Rejected',
  'Closed',
]
export const PROGRAM_ENROLLMENT_STATUSES = [
  'Pending Payment',
  'Enrolled',
  'Completed',
  'Removed',
  'Transferred',
]
export const PROGRAM_PAYMENT_STATUSES = [
  'Not Applicable',
  'Not Paid',
  'Pending',
  'Paid',
  'Admin Verified',
  'Free Approved',
]
export const PROGRAM_BATCH_STATUSES = [
  'Draft',
  'Upcoming',
  'Active',
  'Completed',
  'Cancelled',
]

export function categoryFromTypeAndMode(programType, learningMode) {
  const typeKey = String(programType || '').trim().toLowerCase()
  const modeKey = String(learningMode || '').trim().toLowerCase()
  if (typeKey === 'course' && modeKey === 'online') return 'online_course'
  if (typeKey === 'course' && modeKey === 'offline') return 'offline_course'
  if (typeKey === 'internship' && modeKey === 'online') return 'online_internship'
  if (typeKey === 'internship' && modeKey === 'offline') return 'offline_internship'
  return ''
}

export function formatInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'Contact Us for Pricing'
  return `₹${amount.toLocaleString('en-IN')}`
}

export const DEFAULT_PROGRAM_TEMPLATES = {
  online_course: {
    category: 'online_course',
    name: 'Online Course',
    programType: 'Course',
    learningMode: 'Online',
    headline: 'Structured live & guided online courses across modern tech stacks.',
    description: 'Instructor-led online training with real-time project work, code reviews, and completion certification.',
    imageUrl: '',
    duration: '12 Weeks',
    eligibility: 'Students and graduates from any academic background.',
    certificationInfo: 'Course completion certificate issued by Innovix Projects upon project and assessment review.',
    syllabus: [
      'Core foundations & industry tooling',
      'Guided real-time project architecture',
      'Code reviews, debugging & deployment',
      'Portfolio & interview readiness workshop',
    ],
    learningOutcomes: [
      'Build end-to-end production-style projects',
      'Develop strong technical fundamentals with mentor feedback',
      'Present and explain architectural choices clearly',
    ],
    benefits: [
      { key: 'expert_trainers', title: 'Expert Trainers', description: 'Live mentor-led sessions and structured technical guidance.', enabled: true },
      { key: 'hands_on_projects', title: 'Hands-on Projects', description: 'Build practical capstone deliverables reviewed by mentors.', enabled: true },
      { key: 'career_support', title: 'Career Support', description: 'Resume refinement, LinkedIn review, and technical mock interviews.', enabled: true },
      { key: 'certification', title: 'Certification', description: 'Verified completion certificate from Innovix Projects.', enabled: true },
    ],
    baseFee: 22000,
    modeFee: 0,
    discountAmount: 0,
    taxPercent: 0,
    placement: {
      enabled: false,
      fee: 0,
      minFee: 0,
      maxFee: 0,
      policy: 'not_applicable',
      paymentTiming: 'not_applicable',
      eligibility: '',
      resumePrep: true,
      mockInterviews: false,
      interviewPrep: true,
      jobGuidance: true,
      note: 'Career readiness guidance is included. No separate placement fee applies.',
    },
    domainConfigs: studentDomains.map(domain => ({
      domain,
      active: true,
      published: false,
      admissionsOpen: false,
      price: null,
      duration: '12 Weeks',
      description: '',
      syllabus: [],
    })),
    published: true,
    admissionsOpen: false,
    onlineEnrollmentEnabled: false,
    offlineEnrollmentEnabled: false,
    paymentsEnabled: false,
    enquiryOnly: true,
  },
  offline_course: {
    category: 'offline_course',
    name: 'Offline Course',
    programType: 'Course',
    learningMode: 'Offline',
    headline: 'In-person classroom training with hands-on mentorship and placement assistance.',
    description: 'Classroom-based technical cohort with in-person labs, project mentoring, and configurable placement assistance.',
    imageUrl: '',
    duration: '16 Weeks',
    eligibility: 'Graduates, final-year students, and job seekers able to attend offline classroom sessions.',
    certificationInfo: 'In-person course completion and project evaluation certificate from Innovix Projects.',
    syllabus: [
      'Intensive classroom fundamentals & lab exercises',
      'Team-based capstone product engineering',
      'System design, testing & deployment labs',
      'Resume workshops & mock interview drives',
    ],
    learningOutcomes: [
      'Hands-on classroom experience with real project reviews',
      'Structured readiness for technical interviews',
      'Portfolio-ready project work verified by trainers',
    ],
    benefits: [
      { key: 'expert_trainers', title: 'Expert Trainers', description: 'Daily in-person trainer mentorship and doubt clearing.', enabled: true },
      { key: 'hands_on_projects', title: 'Hands-on Projects', description: 'Guided classroom labs and capstone engineering deliverables.', enabled: true },
      { key: 'career_support', title: 'Career Support', description: 'Resume building, mock interviews, and job application support.', enabled: true },
      { key: 'certification', title: 'Certification', description: 'Verified program completion certificate from Innovix Projects.', enabled: true },
    ],
    baseFee: 25000,
    modeFee: 0,
    discountAmount: 0,
    taxPercent: 0,
    placement: {
      enabled: true,
      fee: null,
      minFee: 25000,
      maxFee: 50000,
      policy: 'pending_confirmation',
      paymentTiming: 'pending_confirmation',
      eligibility: 'Requires course attendance and capstone completion.',
      resumePrep: true,
      mockInterviews: true,
      interviewPrep: true,
      jobGuidance: true,
      note: 'Placement fee (₹25,000 – ₹50,000) policy is pending confirmation. Combined package estimates start from ₹50,000 onwards. No placement fee is collected online prior to policy approval.',
    },
    domainConfigs: studentDomains.map(domain => ({
      domain,
      active: true,
      published: false,
      admissionsOpen: false,
      price: null,
      duration: '16 Weeks',
      description: '',
      syllabus: [],
    })),
    published: true,
    admissionsOpen: false,
    onlineEnrollmentEnabled: false,
    offlineEnrollmentEnabled: false,
    paymentsEnabled: false,
    enquiryOnly: true,
  },
  online_internship: {
    category: 'online_internship',
    name: 'Online Internship',
    programType: 'Internship',
    learningMode: 'Online',
    headline: 'Mentor-led online internships focused on real-time project deliverables.',
    description: 'Practice on real-world briefs with mentor feedback, structured tasks, and portfolio deliverables.',
    imageUrl: '',
    duration: '4 Weeks',
    eligibility: 'Students from any degree, diploma, or academic background.',
    certificationInfo: 'Internship completion certificate with public ID verification.',
    syllabus: [
      'Task-based practical deliverables',
      'Live & recorded mentor walkthroughs',
      'Final internship project review',
      'Portfolio & resume presentation feedback',
    ],
    learningOutcomes: [
      'Complete real project tasks with mentor reviews',
      'Earn an internship certificate with verification ID',
    ],
    benefits: [
      { key: 'expert_trainers', title: 'Expert Trainers', description: 'Structured mentor review and task feedback.', enabled: true },
      { key: 'hands_on_projects', title: 'Hands-on Projects', description: 'Real-time project briefs and portfolio deliverables.', enabled: true },
      { key: 'career_support', title: 'Career Support', description: 'Resume and LinkedIn guidance for your selected role.', enabled: true },
      { key: 'certification', title: 'Certification', description: 'Verifiable internship completion certificate.', enabled: true },
    ],
    baseFee: null,
    modeFee: 0,
    discountAmount: 0,
    taxPercent: 0,
    placement: {
      enabled: false,
      fee: 0,
      minFee: 0,
      maxFee: 0,
      policy: 'not_applicable',
      paymentTiming: 'not_applicable',
      eligibility: '',
      resumePrep: true,
      mockInterviews: false,
      interviewPrep: false,
      jobGuidance: false,
      note: 'Online internships follow existing domain pricing and do not carry a placement fee.',
    },
    domainConfigs: studentDomains.map(domain => ({
      domain,
      active: true,
      published: true,
      admissionsOpen: true,
      price: null,
      duration: '4 Weeks',
      description: '',
      syllabus: [],
    })),
    published: true,
    admissionsOpen: true,
    onlineEnrollmentEnabled: true,
    offlineEnrollmentEnabled: false,
    paymentsEnabled: false,
    enquiryOnly: false,
  },
  offline_internship: {
    category: 'offline_internship',
    name: 'Offline Internship',
    programType: 'Internship',
    learningMode: 'Offline',
    headline: 'In-person offline internship cohorts with guided studio project work.',
    description: 'Work directly with Innovix mentors in an offline classroom/lab setting on practical domain projects.',
    imageUrl: '',
    duration: '4 – 8 Weeks',
    eligibility: 'Students and freshers able to attend offline sessions.',
    certificationInfo: 'Offline internship completion certificate from Innovix Projects.',
    syllabus: [
      'In-person project briefing & setup',
      'Daily mentor check-ins & practical labs',
      'Final project evaluation & presentation',
    ],
    learningOutcomes: [
      'Build real deliverables with face-to-face mentor guidance',
      'Gain team collaboration and presentation confidence',
    ],
    benefits: [
      { key: 'expert_trainers', title: 'Expert Trainers', description: 'In-person technical mentors at our training center.', enabled: true },
      { key: 'hands_on_projects', title: 'Hands-on Projects', description: 'Guided offline studio tasks and final evaluation project.', enabled: true },
      { key: 'career_support', title: 'Career Support', description: 'Portfolio review and career direction guidance.', enabled: true },
      { key: 'certification', title: 'Certification', description: 'Internship completion certificate from Innovix Projects.', enabled: true },
    ],
    baseFee: null,
    modeFee: 0,
    discountAmount: 0,
    taxPercent: 0,
    placement: {
      enabled: false,
      fee: 0,
      minFee: 0,
      maxFee: 0,
      policy: 'not_applicable',
      paymentTiming: 'not_applicable',
      eligibility: '',
      resumePrep: false,
      mockInterviews: false,
      interviewPrep: false,
      jobGuidance: false,
      note: 'Offline internship pricing is configured by Admin once batch schedule is finalized.',
    },
    domainConfigs: studentDomains.map(domain => ({
      domain,
      active: true,
      published: false,
      admissionsOpen: false,
      price: null,
      duration: '4 – 8 Weeks',
      description: '',
      syllabus: [],
    })),
    published: true,
    admissionsOpen: false,
    onlineEnrollmentEnabled: false,
    offlineEnrollmentEnabled: false,
    paymentsEnabled: false,
    enquiryOnly: true,
  },
}

function validNonNegativeNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

/**
 * Computes a transparent fee breakdown for display or server-side authorization.
 * Frontend uses this for display only; the server recomputes authoritatively before any enrollment/order.
 */
export function calculateProgramFee(program, { domain, includeOptionalPlacement = false } = {}) {
  if (!program) {
    return {
      pricingConfigured: false,
      baseFee: null,
      modeFee: 0,
      placementFee: 0,
      placementRange: null,
      combinedEstimatedRange: null,
      discountAmount: 0,
      taxPercent: 0,
      taxAmount: 0,
      subtotalBeforeTax: null,
      payableTotal: null,
      payablePaise: null,
      displayPriceLabel: 'Contact Us for Pricing',
      payableNowAllowed: false,
      hasUnconfirmedPlacementPolicy: false,
    }
  }

  const normalizedDomain = domain ? normalizeInternshipDomain(domain) || domain : ''
  const domainEntry = normalizedDomain
    ? (program.domainConfigs || []).find(item => item.domain === normalizedDomain || normalizeInternshipDomain(item.domain) === normalizedDomain)
    : null

  const rawBaseFee = validNonNegativeNumber(domainEntry?.price) ? domainEntry.price : program.baseFee
  const pricingConfigured = validNonNegativeNumber(rawBaseFee)
  const baseFee = pricingConfigured ? Number(rawBaseFee) : null
  const modeFee = validNonNegativeNumber(program.modeFee) ? Number(program.modeFee) : 0
  const discountAmount = validNonNegativeNumber(program.discountAmount) ? Number(program.discountAmount) : 0
  const taxPercent = validNonNegativeNumber(program.taxPercent) ? Math.min(100, Number(program.taxPercent)) : 0

  const placement = program.placement || {}
  const placementPolicy = placement.policy || 'not_applicable'
  const hasRange = validNonNegativeNumber(placement.minFee) && validNonNegativeNumber(placement.maxFee) && placement.maxFee > 0
  const placementRange = placement.enabled && hasRange
    ? { min: Number(placement.minFee), max: Number(placement.maxFee) }
    : null

  const hasUnconfirmedPlacementPolicy = Boolean(placement.enabled) && placementPolicy === 'pending_confirmation'

  let confirmedPlacementFee = 0
  if (placement.enabled && placement.paymentTiming === 'with_admission' && validNonNegativeNumber(placement.fee)) {
    if (placementPolicy === 'mandatory' || (placementPolicy === 'optional' && includeOptionalPlacement)) {
      confirmedPlacementFee = Number(placement.fee)
    }
  }

  if (!pricingConfigured) {
    return {
      pricingConfigured: false,
      baseFee: null,
      modeFee,
      placementFee: 0,
      placementRange,
      combinedEstimatedRange: null,
      discountAmount,
      taxPercent,
      taxAmount: 0,
      subtotalBeforeTax: null,
      payableTotal: null,
      payablePaise: null,
      displayPriceLabel: 'Contact Us for Pricing',
      payableNowAllowed: false,
      hasUnconfirmedPlacementPolicy,
    }
  }

  const combinedEstimatedRange = placementRange
    ? {
        min: Math.max(0, baseFee + modeFee + placementRange.min - discountAmount),
        max: Math.max(0, baseFee + modeFee + placementRange.max - discountAmount),
      }
    : null

  const rawSubtotal = Math.max(0, baseFee + modeFee + confirmedPlacementFee - discountAmount)
  const taxAmount = Math.round(rawSubtotal * (taxPercent / 100) * 100) / 100
  const payableTotal = Math.round((rawSubtotal + taxAmount) * 100) / 100
  const payablePaise = Math.round(payableTotal * 100)

  const displayPriceLabel = combinedEstimatedRange && hasUnconfirmedPlacementPolicy
    ? `${formatInr(combinedEstimatedRange.min)} onwards`
    : formatInr(payableTotal)

  const payableNowAllowed = Boolean(
    pricingConfigured &&
    program.paymentsEnabled &&
    !program.enquiryOnly &&
    !hasUnconfirmedPlacementPolicy &&
    payablePaise >= 100
  )

  return {
    pricingConfigured: true,
    baseFee,
    modeFee,
    placementFee: confirmedPlacementFee,
    placementRange,
    combinedEstimatedRange,
    discountAmount,
    taxPercent,
    taxAmount,
    subtotalBeforeTax: rawSubtotal,
    payableTotal,
    payablePaise,
    displayPriceLabel,
    payableNowAllowed,
    hasUnconfirmedPlacementPolicy,
  }
}
