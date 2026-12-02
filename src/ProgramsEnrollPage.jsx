import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Code2,
  Compass,
  GraduationCap,
  Info,
  Layers3,
  Link2,
  MapPin,
  Monitor,
  Shield,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react'
import {
  DEFAULT_PROGRAM_TEMPLATES,
  calculateProgramFee,
  categoryFromTypeAndMode,
  formatInr,
} from '../shared/programs.js'
import { normalizeInternshipDomain, sameInternshipDomain } from '../shared/internship-domain.js'
import { normalizePhone } from '../shared/phone.js'
import { approvedInternshipRoles, internshipDisplayName } from './approved-internships.js'
import { apiFetch, submitPublic } from './api'
import { LinkedInIcon, WhatsAppIcon } from './components'
import { PhoneField } from './PhoneField'
import { useSite } from './site-context'
import { studentFetch } from './student-api'
import { useStudentSession } from './student-session-context'
import './programs-enroll.css'

const CANONICAL_ORIGIN = 'https://innovixprojects.sempraxis.com'

const benefitIcons = {
  expert_trainers: GraduationCap,
  hands_on_projects: Code2,
  career_support: Briefcase,
  certification: Award,
}

const domainIconMap = {
  'Frontend Developer': Code2,
  'UI/UX Designer': Sparkles,
  'Python Developer': Zap,
  'Content Creation': BookOpen,
  'Cyber Security': Shield,
  'Full Stack Development': Layers3,
  'Data Analytics': Compass,
  'Data Analyst': Compass,
  'AI & Machine Learning': Sparkles,
}

function BenefitIcon({ iconKey }) {
  const Icon = benefitIcons[iconKey] || CheckCircle2
  return <Icon size={20} aria-hidden="true" />
}

function DomainIcon({ name, size = 16 }) {
  const display = internshipDisplayName(name)
  const Icon = domainIconMap[name] || domainIconMap[display] || Briefcase
  return <Icon size={size} aria-hidden="true" />
}

function resolveInitialSelection(searchParams) {
  const rawCategory = searchParams.get('category')
  const rawType = searchParams.get('type')
  const rawMode = searchParams.get('mode')
  const rawDomain = searchParams.get('domain')

  let programType = 'Course'
  let learningMode = 'Online'

  if (rawCategory === 'offline_course') {
    programType = 'Course'
    learningMode = 'Offline'
  } else if (rawCategory === 'online_internship') {
    programType = 'Internship'
    learningMode = 'Online'
  } else if (rawCategory === 'offline_internship') {
    programType = 'Internship'
    learningMode = 'Offline'
  } else if (rawCategory === 'online_course') {
    programType = 'Course'
    learningMode = 'Online'
  } else {
    if (rawType && rawType.toLowerCase() === 'internship') programType = 'Internship'
    if (rawMode && rawMode.toLowerCase() === 'offline') learningMode = 'Offline'
  }

  const domain = normalizeInternshipDomain(rawDomain) || 'Full Stack Development'
  return { programType, learningMode, domain, batchId: searchParams.get('batch') || '' }
}

function buildFallbackCatalog(domains) {
  return Object.values(DEFAULT_PROGRAM_TEMPLATES).map(template => {
    if (template.category === 'online_internship') {
      return {
        ...template,
        domainConfigs: template.domainConfigs.map(dc => {
          const liveDomain = (domains || []).find(item => sameInternshipDomain(item.name, dc.domain))
          return {
            ...dc,
            active: liveDomain ? Boolean(liveDomain.active) : true,
            published: liveDomain ? Boolean(liveDomain.active) : true,
            admissionsOpen: liveDomain ? Boolean(liveDomain.applicationsOpen) : true,
            price: liveDomain && typeof liveDomain.price === 'number' ? liveDomain.price : 499,
          }
        }),
      }
    }
    return template
  })
}

export default function ProgramsEnrollPage() {
  const { settings, domains: siteDomains } = useSite()
  const { student, csrfToken } = useStudentSession() || {}
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const resolved = useMemo(() => resolveInitialSelection(searchParams), [searchParams])
  const programType = resolved.programType
  const learningMode = resolved.learningMode
  const selectedDomain = resolved.domain
  const [selectedBatchId, setSelectedBatchId] = useState(resolved.batchId)
  const [placementOptIn, setPlacementOptIn] = useState(false)

  const [catalogState, setCatalogState] = useState({
    loading: true,
    error: '',
    programs: null,
    batches: [],
  })
  const [catalogVersion, setCatalogVersion] = useState(0)

  const [showEnquiryForm, setShowEnquiryForm] = useState(false)
  const [enquiryState, setEnquiryState] = useState({ busy: false, sent: false, error: '' })
  const [enrollState, setEnrollState] = useState({ busy: false, error: '', notice: '', enrollment: null })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    apiFetch('/programs/catalog')
      .then(data => {
        if (!active) return
        setCatalogState({
          loading: false,
          error: '',
          programs: Array.isArray(data?.programs) ? data.programs : null,
          batches: Array.isArray(data?.batches) ? data.batches : [],
        })
      })
      .catch(err => {
        if (!active) return
        setCatalogState(prev => ({
          ...prev,
          loading: false,
          error: err.message || 'Unable to load latest programs catalog.',
        }))
      })
    const onRefresh = () => setCatalogVersion(v => v + 1)
    window.addEventListener('innovix-content-change', onRefresh)
    return () => {
      active = false
      window.removeEventListener('innovix-content-change', onRefresh)
    }
  }, [catalogVersion])

  const programsList = useMemo(
    () => catalogState.programs || buildFallbackCatalog(siteDomains),
    [catalogState.programs, siteDomains]
  )

  const activeCategory = categoryFromTypeAndMode(programType, learningMode) || 'online_course'
  const activeProgram = programsList.find(item => item.category === activeCategory) || programsList[0]

  const onlineCounterpart = programsList.find(
    item => item.category === (programType === 'Course' ? 'online_course' : 'online_internship')
  )
  const offlineCounterpart = programsList.find(
    item => item.category === (programType === 'Course' ? 'offline_course' : 'offline_internship')
  )

  const availableDomains = useMemo(() => {
    const map = new Map((activeProgram?.domainConfigs || []).map(item => [normalizeInternshipDomain(item.domain) || item.domain, item]))
    return approvedInternshipRoles.map(role => {
      const canonical = normalizeInternshipDomain(role) || role
      const dc = map.get(canonical)
      return {
        canonical,
        display: internshipDisplayName(canonical),
        active: dc ? dc.active !== false : true,
        published: dc ? Boolean(dc.published) : false,
        admissionsOpen: dc ? Boolean(dc.admissionsOpen) : false,
        price: dc?.price ?? null,
        duration: dc?.duration || activeProgram?.duration || '',
        description: dc?.description || '',
      }
    })
  }, [activeProgram])

  const selectedDomainInfo = availableDomains.find(d => d.canonical === selectedDomain) || availableDomains[0]

  const matchingBatches = useMemo(() => {
    return (catalogState.batches || []).filter(
      b => b.programCategory === activeCategory && sameInternshipDomain(b.domain, selectedDomainInfo?.canonical)
    )
  }, [catalogState.batches, activeCategory, selectedDomainInfo?.canonical])

  const selectedBatch = matchingBatches.find(b => String(b._id) === String(selectedBatchId)) || null

  const fee = useMemo(
    () => calculateProgramFee(activeProgram, {
      domain: selectedDomainInfo?.canonical,
      includeOptionalPlacement: placementOptIn,
    }),
    [activeProgram, selectedDomainInfo?.canonical, placementOptIn]
  )

  const onlineCardFee = useMemo(
    () => calculateProgramFee(onlineCounterpart, { domain: selectedDomainInfo?.canonical }),
    [onlineCounterpart, selectedDomainInfo?.canonical]
  )
  const offlineCardFee = useMemo(
    () => calculateProgramFee(offlineCounterpart, { domain: selectedDomainInfo?.canonical }),
    [offlineCounterpart, selectedDomainInfo?.canonical]
  )

  const syncSelection = (nextType, nextMode, nextDomain, nextBatch = '') => {
    const cat = categoryFromTypeAndMode(nextType, nextMode) || 'online_course'
    setSelectedBatchId(nextBatch)
    setEnrollState({ busy: false, error: '', notice: '', enrollment: null })
    setEnquiryState({ busy: false, sent: false, error: '' })
    const params = { category: cat, domain: nextDomain }
    if (nextBatch) params.batch = nextBatch
    setSearchParams(params, { replace: true })
  }

  const returnToCurrent = `/programs/enroll?category=${encodeURIComponent(activeCategory)}&domain=${encodeURIComponent(selectedDomainInfo?.canonical || '')}${selectedBatchId ? `&batch=${encodeURIComponent(selectedBatchId)}` : ''}`
  const canonicalShareUrl = `${CANONICAL_ORIGIN}${returnToCurrent}`

  const programWhatsAppText = useMemo(() => {
    const batchPart = selectedBatch
      ? `\nSelected Batch: ${selectedBatch.name} (${selectedBatch.code}${selectedBatch.classTiming ? ` · ${selectedBatch.classTiming}` : ''})`
      : ''
    return `Hi Innovix Projects! 👋\n\nI would like pricing and enrollment details for:\nProgram: ${activeProgram?.name || `${learningMode} ${programType}`}\nCategory: ${programType}\nLearning Mode: ${learningMode}\nDomain: ${selectedDomainInfo?.display || selectedDomain}${batchPart}\n\nPlease share schedule, syllabus, eligibility, and admission steps. Thank you!`
  }, [activeProgram?.name, learningMode, programType, selectedDomainInfo?.display, selectedDomain, selectedBatch])

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(canonicalShareUrl)
        setCopied(true)
        setTimeout(() => setCopied(false), 2500)
      }
    } catch {
      // Clipboard unsupported
    }
  }

  const handleEnrollProgram = async () => {
    if (!student) {
      navigate('/login', { state: { returnTo: returnToCurrent, notice: 'Log in or create an account to enroll in this program.' } })
      return
    }
    if (activeCategory === 'online_internship') {
      navigate(`/internships/${encodeURIComponent(selectedDomainInfo.canonical)}#internship-payment`)
      return
    }
    if (enrollState.busy) return
    setEnrollState({ busy: true, error: '', notice: '', enrollment: null })
    try {
      const created = await studentFetch('/student/programs/enroll', {
        method: 'POST',
        headers: { 'X-CSRF-Token': csrfToken || '' },
        body: JSON.stringify({
          category: activeCategory,
          domain: selectedDomainInfo.canonical,
          batchId: selectedBatch?._id || undefined,
          placementOptIn,
        }),
      })
      setEnrollState({
        busy: false,
        error: '',
        notice: 'Program enrollment created! View your enrollment and payment options in the Student Dashboard.',
        enrollment: created,
      })
    } catch (err) {
      setEnrollState({
        busy: false,
        error: err.message || 'Enrollment could not be completed.',
        notice: '',
        enrollment: null,
      })
    }
  }

  const handleSubmitEnquiry = async (event) => {
    event.preventDefault()
    if (enquiryState.busy) return
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form)
    let phone
    try {
      phone = normalizePhone(values.phoneCountry, values.phone, true)
    } catch (phoneError) {
      setEnquiryState({ busy: false, sent: false, error: phoneError.message })
      return
    }
    setEnquiryState({ busy: true, sent: false, error: '' })
    try {
      await submitPublic('/programs/enquire', {
        category: activeCategory,
        domain: selectedDomainInfo.canonical,
        batchId: selectedBatch?._id || undefined,
        studentName: values.studentName,
        email: values.email,
        ...phone,
        college: values.college,
        degreeCourse: values.degreeCourse,
        studyYear: values.studyYear,
        message: values.message,
        placementOptIn,
      })
      event.currentTarget.reset()
      setEnquiryState({ busy: false, sent: true, error: '' })
    } catch (err) {
      setEnquiryState({ busy: false, sent: false, error: err.message || 'Could not submit enquiry.' })
    }
  }

  if (settings.programsEnabled === false) {
    return (
      <section className="pe-page">
        <div className="pe-container" style={{ padding: '72px 0' }}>
          <p className="pe-notice">Programs &amp; Enrollment are currently unavailable. Please check back soon.</p>
        </div>
      </section>
    )
  }

  const isOnlineInternship = activeCategory === 'online_internship'
  const canDirectEnroll = Boolean(
    !isOnlineInternship &&
    activeProgram?.admissionsOpen &&
    selectedDomainInfo?.active &&
    selectedDomainInfo?.published &&
    selectedDomainInfo?.admissionsOpen &&
    !activeProgram?.enquiryOnly &&
    fee.pricingConfigured
  )

  const enabledBenefits = (activeProgram?.benefits || []).filter(b => b.enabled !== false)
  const activeSyllabus = (availableDomains.find(d => d.canonical === selectedDomainInfo?.canonical)?.syllabus?.length
    ? availableDomains.find(d => d.canonical === selectedDomainInfo?.canonical).syllabus
    : activeProgram?.syllabus) || []

  return (
    <div className="pe-page">
      {/* ── Hero + Two-Column Main Workspace ───────────────────────────────── */}
      <section className="pe-hero">
        <div className="pe-container pe-hero-grid">
          {/* ── Left Column: Hero, Dynamic Benefits, Program Cards & Syllabus ─ */}
          <div className="pe-left">
            <div className="pe-badge">
              <span className="pe-pulse" aria-hidden="true" />
              <span>Programs &amp; Enrollment</span>
            </div>

            <h1 className="pe-hero-title">
              Build Your Tech Career with <em>Innovix Projects.</em>
            </h1>

            <p className="pe-hero-desc">
              {activeProgram?.headline || 'Choose between structured Online and Offline Courses or mentor-led Internships built around real project deliverables and career readiness.'}
            </p>

            {/* Configured Benefits Cards (Only shows Admin-enabled benefits) */}
            {enabledBenefits.length > 0 && (
              <div className="pe-benefits-grid" aria-label="Configured program benefits">
                {enabledBenefits.map(benefit => (
                  <article className="pe-benefit-card" key={benefit.key || benefit.title}>
                    <div className="pe-benefit-icon">
                      <BenefitIcon iconKey={benefit.key} />
                    </div>
                    <div>
                      <h3>{benefit.title}</h3>
                      <p>{benefit.description}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Dynamic 2-Card Comparison Grid (Course mode vs Internship mode) */}
            <div className="pe-section-block">
              <div className="pe-block-head">
                <span className="pe-eyebrow">
                  {programType === 'Course' ? 'Course tracks' : 'Internship tracks'}
                </span>
                <h2>
                  {programType === 'Course'
                    ? 'Compare Online & Offline Courses'
                    : 'Compare Online & Offline Internships'}
                </h2>
              </div>

              <div className="pe-mode-cards">
                {/* Online Card */}
                <button
                  type="button"
                  className={`pe-mode-card${learningMode === 'Online' ? ' pe-mode-card--active' : ''}`}
                  onClick={() => syncSelection(programType, 'Online', selectedDomainInfo.canonical)}
                  aria-pressed={learningMode === 'Online'}
                >
                  <div className="pe-mc-top">
                    <span className="pe-mc-chip">
                      <Monitor size={14} aria-hidden="true" /> Online Mode
                    </span>
                    {learningMode === 'Online' && <span className="pe-mc-selected">Selected</span>}
                  </div>
                  <h3>{onlineCounterpart?.name || `Online ${programType}`}</h3>
                  <p className="pe-mc-price">
                    {onlineCardFee.pricingConfigured ? onlineCardFee.displayPriceLabel : 'Contact Us for Pricing'}
                  </p>
                  <p className="pe-mc-desc">
                    {onlineCounterpart?.description}
                  </p>
                  <div className="pe-mc-meta">
                    <span><Clock size={13} aria-hidden="true" /> {onlineCounterpart?.duration || 'Flexible'}</span>
                    <span>
                      {programType === 'Internship'
                        ? 'Existing DB domain fee'
                        : onlineCounterpart?.admissionsOpen ? 'Admissions Open' : 'Enquiry Mode'}
                    </span>
                  </div>
                </button>

                {/* Offline Card */}
                <button
                  type="button"
                  className={`pe-mode-card${learningMode === 'Offline' ? ' pe-mode-card--active' : ''}`}
                  onClick={() => syncSelection(programType, 'Offline', selectedDomainInfo.canonical)}
                  aria-pressed={learningMode === 'Offline'}
                >
                  <div className="pe-mc-top">
                    <span className="pe-mc-chip pe-mc-chip--offline">
                      <Building2 size={14} aria-hidden="true" /> Offline Mode
                    </span>
                    {learningMode === 'Offline' && <span className="pe-mc-selected">Selected</span>}
                  </div>
                  <h3>{offlineCounterpart?.name || `Offline ${programType}`}</h3>
                  <p className="pe-mc-price">
                    {offlineCardFee.pricingConfigured
                      ? offlineCardFee.displayPriceLabel
                      : 'Contact Us for Pricing'}
                  </p>
                  {offlineCardFee.hasUnconfirmedPlacementPolicy && offlineCardFee.placementRange && (
                    <p className="pe-mc-subprice">
                      Course: {formatInr(offlineCardFee.baseFee)} · Placement Est.: {formatInr(offlineCardFee.placementRange.min)}–{formatInr(offlineCardFee.placementRange.max)}
                    </p>
                  )}
                  <p className="pe-mc-desc">
                    {offlineCounterpart?.description}
                  </p>
                  <div className="pe-mc-meta">
                    <span><MapPin size={13} aria-hidden="true" /> Classroom / Studio</span>
                    <span>
                      {offlineCounterpart?.admissionsOpen && offlineCardFee.pricingConfigured
                        ? 'Admissions Open'
                        : 'Enquiry Only'}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Syllabus, Duration & Eligibility */}
            <div className="pe-section-block pe-details-box">
              <div className="pe-details-grid">
                <div>
                  <span className="pe-eyebrow">Program curriculum</span>
                  <h3>{activeProgram?.name} — {selectedDomainInfo?.display}</h3>
                  <p className="pe-detail-copy">{selectedDomainInfo?.description || activeProgram?.description}</p>
                  {activeSyllabus.length > 0 && (
                    <ul className="pe-syllabus-list">
                      {activeSyllabus.map(item => (
                        <li key={item}><Check size={14} aria-hidden="true" /> {item}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="pe-info-cards">
                  <div className="pe-mini-info">
                    <Clock size={16} aria-hidden="true" />
                    <div>
                      <strong>Duration</strong>
                      <span>{selectedDomainInfo?.duration || activeProgram?.duration || 'Configured per batch'}</span>
                    </div>
                  </div>
                  <div className="pe-mini-info">
                    <Users size={16} aria-hidden="true" />
                    <div>
                      <strong>Eligibility</strong>
                      <span>{activeProgram?.eligibility || 'Open to students & graduates'}</span>
                    </div>
                  </div>
                  <div className="pe-mini-info">
                    <Award size={16} aria-hidden="true" />
                    <div>
                      <strong>Certification</strong>
                      <span>{activeProgram?.certificationInfo || 'Completion certificate from Innovix Projects'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Right Column: Sticky Interactive Enrollment Panel ───────────── */}
          <aside className="pe-right" aria-label="Program selection and fee calculator">
            <div className="pe-panel">
              <div className="pe-panel-head">
                <span className="pe-eyebrow">Interactive Builder</span>
                <h2>Choose Your Program</h2>
              </div>

              {/* Step 1: Course vs Internship */}
              <div className="pe-control-group">
                <span className="pe-control-label">1. Program Type</span>
                <div className="pe-tabs" role="tablist" aria-label="Select Course or Internship">
                  {['Course', 'Internship'].map(type => (
                    <button
                      key={type}
                      type="button"
                      role="tab"
                      aria-selected={programType === type}
                      className={`pe-tab${programType === type ? ' pe-tab--active' : ''}`}
                      onClick={() => syncSelection(type, learningMode, selectedDomainInfo.canonical)}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 2: Domain / Specialization */}
              <div className="pe-control-group">
                <label className="pe-control-label" htmlFor="pe-domain-select">
                  2. Domain / Specialization
                </label>
                <select
                  id="pe-domain-select"
                  className="pe-select"
                  value={selectedDomainInfo?.canonical || ''}
                  onChange={e => syncSelection(programType, learningMode, e.target.value)}
                >
                  {availableDomains.map(item => (
                    <option key={item.canonical} value={item.canonical}>
                      {item.display}
                      {!isOnlineInternship && !item.published ? ' (Enquiry Only)' : ''}
                    </option>
                  ))}
                </select>
                <div className="pe-domain-pills">
                  {availableDomains.map(item => (
                    <button
                      key={item.canonical}
                      type="button"
                      className={`pe-pill${selectedDomainInfo?.canonical === item.canonical ? ' pe-pill--active' : ''}`}
                      onClick={() => syncSelection(programType, learningMode, item.canonical)}
                      aria-pressed={selectedDomainInfo?.canonical === item.canonical}
                    >
                      <DomainIcon name={item.canonical} size={13} />
                      <span>{item.display}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 3: Online vs Offline Mode */}
              <div className="pe-control-group">
                <span className="pe-control-label">3. Learning Mode</span>
                <div className="pe-tabs" role="group" aria-label="Select Online or Offline mode">
                  {['Online', 'Offline'].map(mode => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={learningMode === mode}
                      className={`pe-tab${learningMode === mode ? ' pe-tab--active' : ''}`}
                      onClick={() => syncSelection(programType, mode, selectedDomainInfo.canonical)}
                    >
                      {mode === 'Online' ? <Monitor size={14} aria-hidden="true" /> : <Building2 size={14} aria-hidden="true" />}
                      <span>{mode}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 4: Batch Selection (if applicable) */}
              <div className="pe-control-group">
                <label className="pe-control-label" htmlFor="pe-batch-select">
                  4. Available Batch
                </label>
                {matchingBatches.length > 0 ? (
                  <select
                    id="pe-batch-select"
                    className="pe-select"
                    value={selectedBatchId}
                    onChange={e => setSelectedBatchId(e.target.value)}
                  >
                    <option value="">Select a batch (or ask team)</option>
                    {matchingBatches.map(batch => (
                      <option
                        key={batch._id}
                        value={batch._id}
                        disabled={batch.seatsRemaining <= 0}
                      >
                        {batch.name} · {batch.code} ({batch.seatsRemaining}/{batch.maxSeats} seats left)
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="pe-batch-empty">
                    <Calendar size={14} aria-hidden="true" />
                    <span>
                      {isOnlineInternship
                        ? 'Monthly cohorts are assigned automatically upon enrollment.'
                        : 'Upcoming batch dates will be confirmed by Admissions.'}
                    </span>
                  </div>
                )}

                {selectedBatch && (
                  <div className="pe-batch-meta">
                    <span><strong>Schedule:</strong> {selectedBatch.classTiming || 'TBA'}</span>
                    <span><strong>Trainer:</strong> {selectedBatch.trainer}</span>
                    <span><strong>Seats Left:</strong> {selectedBatch.seatsRemaining} / {selectedBatch.maxSeats}</span>
                    {learningMode === 'Offline' && selectedBatch.offlineLocation && (
                      <span><strong>Location:</strong> {selectedBatch.offlineLocation}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Step 5: Program Benefits (Category-accurate) */}
              {enabledBenefits.length > 0 && (
                <div className="pe-control-group">
                  <span className="pe-control-label">5. Included Highlights</span>
                  <ul className="pe-panel-benefits">
                    {enabledBenefits.map(item => (
                      <li key={item.key || item.title}>
                        <Check size={13} aria-hidden="true" />
                        <span>{item.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Step 6: Placement Support Options (when enabled on program) */}
              {activeProgram?.placement?.enabled && (
                <div className="pe-placement-box">
                  <div className="pe-placement-head">
                    <Briefcase size={15} aria-hidden="true" />
                    <strong>Placement Support</strong>
                    <span className="pe-policy-tag">
                      {activeProgram.placement.policy === 'pending_confirmation'
                        ? 'Policy Pending Confirmation'
                        : activeProgram.placement.policy.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="pe-placement-flags">
                    {activeProgram.placement.resumePrep && <span>Resume Prep</span>}
                    {activeProgram.placement.mockInterviews && <span>Mock Interviews</span>}
                    {activeProgram.placement.interviewPrep && <span>Interview Prep</span>}
                    {activeProgram.placement.jobGuidance && <span>Job Guidance</span>}
                  </div>
                  {activeProgram.placement.policy === 'optional' && (
                    <label className="pe-placement-toggle">
                      <input
                        type="checkbox"
                        checked={placementOptIn}
                        onChange={e => setPlacementOptIn(e.target.checked)}
                      />
                      <span>Include optional placement support ({formatInr(activeProgram.placement.fee)})</span>
                    </label>
                  )}
                  <p className="pe-placement-note">
                    <Info size={13} aria-hidden="true" />
                    <span>{activeProgram.placement.note || 'Placement assistance focuses on technical readiness and interview preparation.'}</span>
                  </p>
                </div>
              )}

              {/* Dynamic Fee Summary */}
              <div className="pe-fee-summary" aria-live="polite">
                <div className="pe-fee-row">
                  <span>{programType} Fee ({learningMode})</span>
                  <strong>{fee.pricingConfigured ? formatInr(fee.baseFee) : 'Contact Us for Pricing'}</strong>
                </div>
                {fee.modeFee > 0 && (
                  <div className="pe-fee-row">
                    <span>Learning Mode Fee</span>
                    <span>{formatInr(fee.modeFee)}</span>
                  </div>
                )}
                {fee.placementRange && (
                  <div className="pe-fee-row">
                    <span>Placement Fee (Est. Range)</span>
                    <span>{formatInr(fee.placementRange.min)} – {formatInr(fee.placementRange.max)}</span>
                  </div>
                )}
                {fee.placementFee > 0 && (
                  <div className="pe-fee-row">
                    <span>Confirmed Placement Fee</span>
                    <span>{formatInr(fee.placementFee)}</span>
                  </div>
                )}
                {fee.discountAmount > 0 && (
                  <div className="pe-fee-row pe-fee-discount">
                    <span>Approved Discount</span>
                    <span>− {formatInr(fee.discountAmount)}</span>
                  </div>
                )}
                {fee.taxAmount > 0 && (
                  <div className="pe-fee-row">
                    <span>Taxes ({fee.taxPercent}%)</span>
                    <span>{formatInr(fee.taxAmount)}</span>
                  </div>
                )}

                <div className="pe-fee-total">
                  <span>
                    {!fee.pricingConfigured
                      ? 'Fee Status'
                      : fee.hasUnconfirmedPlacementPolicy
                        ? 'Estimated Combined Package'
                        : 'Total Payable'}
                  </span>
                  <strong>
                    {!fee.pricingConfigured
                      ? 'Contact Us for Pricing'
                      : fee.hasUnconfirmedPlacementPolicy && fee.combinedEstimatedRange
                        ? `${formatInr(fee.combinedEstimatedRange.min)} onwards`
                        : formatInr(fee.payableTotal)}
                  </strong>
                </div>

                {fee.hasUnconfirmedPlacementPolicy && fee.combinedEstimatedRange && (
                  <p className="pe-fee-hint">
                    Estimated combined range: {formatInr(fee.combinedEstimatedRange.min)} – {formatInr(fee.combinedEstimatedRange.max)}. Unconfirmed placement fees are not collected online.
                  </p>
                )}
                {!fee.pricingConfigured && (
                  <p className="pe-fee-hint">
                    Pricing for {activeProgram?.name} is configured after batch confirmation. Payment is disabled; submit an enquiry below.
                  </p>
                )}
              </div>

              {/* Error & Success Feedback */}
              {enrollState.error && <p className="pe-alert pe-alert--error" role="alert">{enrollState.error}</p>}
              {enrollState.notice && (
                <div className="pe-alert pe-alert--success" role="status">
                  <p>{enrollState.notice}</p>
                  <Link to="/student" className="pe-text-link">Open Student Dashboard <ChevronRight size={14} /></Link>
                </div>
              )}

              {/* Primary & Secondary Action Buttons */}
              <div className="pe-actions">
                {isOnlineInternship ? (
                  <>
                    <Link
                      className="pe-btn pe-btn--primary"
                      to={`/internships/${encodeURIComponent(selectedDomainInfo.canonical)}#internship-payment`}
                    >
                      Enroll in Online Internship <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                    <Link className="pe-btn pe-btn--outline" to="/internships#internship-application">
                      Apply for Internship
                    </Link>
                  </>
                ) : (
                  <>
                    {canDirectEnroll ? (
                      <button
                        type="button"
                        className="pe-btn pe-btn--primary"
                        onClick={handleEnrollProgram}
                        disabled={enrollState.busy}
                      >
                        {enrollState.busy
                          ? 'Processing...'
                          : student
                            ? 'Confirm Program Enrollment'
                            : 'Login / Register to Enroll'}
                        <ChevronRight size={16} aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="pe-btn pe-btn--primary"
                        onClick={() => setShowEnquiryForm(val => !val)}
                      >
                        {showEnquiryForm ? 'Hide Enquiry Form' : 'Submit Program Enquiry'}
                        <ChevronRight size={16} aria-hidden="true" />
                      </button>
                    )}

                    {canDirectEnroll && (
                      <button
                        type="button"
                        className="pe-btn pe-btn--outline"
                        onClick={() => setShowEnquiryForm(val => !val)}
                      >
                        Request Callback / Enquiry
                      </button>
                    )}

                    {!fee.payableNowAllowed && (
                      <p className="pe-payment-badge">
                        Online payment is disabled ({!fee.pricingConfigured ? 'pricing unconfigured' : fee.hasUnconfirmedPlacementPolicy ? 'placement policy pending confirmation' : 'enquiry-only / disabled by Admin'}).
                      </p>
                    )}
                  </>
                )}

                {settings.whatsapp && (
                  <a
                    className="pe-btn pe-btn--whatsapp"
                    href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(programWhatsAppText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <WhatsAppIcon size={16} />
                    <span>Enquire on WhatsApp</span>
                  </a>
                )}
              </div>

              {/* Inline Enquiry Form for Online Course, Offline Course, Offline Internship */}
              {!isOnlineInternship && showEnquiryForm && (
                <form className="pe-enquiry-form" onSubmit={handleSubmitEnquiry}>
                  <h3>Enquire: {activeProgram?.name} ({selectedDomainInfo?.display})</h3>
                  {enquiryState.error && <p className="pe-alert pe-alert--error" role="alert">{enquiryState.error}</p>}
                  {enquiryState.sent ? (
                    <p className="pe-alert pe-alert--success" role="status">
                      Thank you! Your enquiry has been saved for {activeProgram?.name} — {selectedDomainInfo?.display}. Our team will contact you shortly.
                    </p>
                  ) : (
                    <>
                      <label>
                        Full Name
                        <input name="studentName" required maxLength={120} defaultValue={student?.fullName || ''} />
                      </label>
                      <label>
                        Email Address
                        <input name="email" type="email" required maxLength={254} defaultValue={student?.email || ''} />
                      </label>
                      <PhoneField required />
                      <div className="pe-form-row">
                        <label>
                          College / Organization
                          <input name="college" maxLength={180} defaultValue={student?.college || ''} />
                        </label>
                        <label>
                          Degree / Role
                          <input name="degreeCourse" maxLength={160} defaultValue={student?.course || ''} />
                        </label>
                      </div>
                      <label>
                        Message / Questions
                        <textarea name="message" rows={3} maxLength={4000} placeholder={`Interested in ${activeProgram?.name} (${selectedDomainInfo?.display})...`} />
                      </label>
                      <button type="submit" className="pe-btn pe-btn--primary" disabled={enquiryState.busy}>
                        {enquiryState.busy ? 'Submitting...' : 'Send Enquiry'}
                      </button>
                    </>
                  )}
                </form>
              )}

              {/* Share Controls (Canonical Public URL Only) */}
              <div className="pe-share-block">
                <span className="pe-control-label">Share this program</span>
                <div className="pe-share-row">
                  <a
                    className="pe-share-btn"
                    href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`Explore ${activeProgram?.name} (${selectedDomainInfo?.display}) at Innovix Projects: ${canonicalShareUrl}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <WhatsAppIcon size={14} /> WhatsApp
                  </a>
                  <a
                    className="pe-share-btn"
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(canonicalShareUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <LinkedInIcon size={14} /> LinkedIn
                  </a>
                  <button type="button" className="pe-share-btn" onClick={handleCopyLink}>
                    {copied ? <Check size={14} aria-hidden="true" /> : <Link2 size={14} aria-hidden="true" />}
                    <span>{copied ? 'Copied!' : 'Copy link'}</span>
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  )
}
