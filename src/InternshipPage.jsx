import { approvedInternshipTracks, internshipDisplayName } from './approved-internships.js'
import { InternshipForm } from './InternshipForm'
import InternshipHighlights from './InternshipHighlights'
import { InternshipIndicators } from './InternshipIndicators'
import { useSite } from './site-context'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, Award, BookOpen, Briefcase, Check, CheckCircle,
  ChevronRight, Code2, FileText, GraduationCap, Layers3, Link2,
  Shield, Sparkles, Users, Zap,
} from 'lucide-react'
import { WhatsAppIcon, LinkedInIcon } from './components'
import { TodayTechUpdate } from './TechNews'
import './internship-page.css'

const CANONICAL_ORIGIN = 'https://innovixprojects.sempraxis.com'

// ─── Static content ───────────────────────────────────────────────────────────

const benefits = [
  {
    Icon: Code2,
    title: 'Learn by doing',
    desc: 'Practice on real-time project work with technical guidance and structured feedback.',
  },
  {
    Icon: Briefcase,
    title: 'Build your portfolio',
    desc: 'Turn completed assignments into tangible examples you can explain and share with confidence.',
  },
  {
    Icon: GraduationCap,
    title: 'Career development',
    desc: 'Get support building your resume, LinkedIn presence, and career-ready skill set.',
  },
  {
    Icon: Award,
    title: 'Completion certificate',
    desc: 'Finish the program with an internship certificate issued by Innovix Projects.',
  },
]

const programIncludes = [
  'Real-time project briefs',
  'Mentor review and feedback',
  'Task-based learning path',
  'Portfolio-ready deliverables',
  'Completion certificate',
  'Resume and career guidance',
]

const domainIconMap = {
  'Frontend Developer': Code2,
  'UI/UX Designer': Sparkles,
  'Python Developer': Zap,
  'Content Creation': FileText,
  'Cyber Security': Shield,
  'Full Stack Development': Layers3,
  'Data Analyst': BookOpen,
  'Data Analytics': BookOpen,
  'AI & Machine Learning': Sparkles,
}

function TrackIcon({ name, size = 16, className = '' }) {
  const Icon = domainIconMap[name] || Briefcase
  return <Icon size={size} className={className} aria-hidden="true" />
}

// ─── Domain selector pill ─────────────────────────────────────────────────────

function DomainPill({ track, selected, onSelect, settings }) {
  const name = internshipDisplayName(track.name)
  const inactive = !track.active || (!settings.internshipsEnabled)
  const closed = !settings.internshipApplicationsEnabled || !track.applicationsOpen
  return (
    <button
      type="button"
      className={`ip-domain-pill${selected ? ' ip-domain-pill--selected' : ''}${inactive ? ' ip-domain-pill--inactive' : ''}`}
      onClick={() => onSelect(track)}
      aria-pressed={selected}
      aria-label={`Select ${name} internship`}
    >
      <span className="ip-pill-icon"><TrackIcon name={name} size={16} /></span>
      <span className="ip-pill-name">{name}</span>
      {closed && !inactive && <span className="ip-pill-badge ip-pill-badge--closed">Closed</span>}
      {inactive && <span className="ip-pill-badge ip-pill-badge--inactive">Unavailable</span>}
      {!inactive && !closed && track.liveClassEnabled && (
        <span className="ip-pill-badge ip-pill-badge--live">Live</span>
      )}
    </button>
  )
}

// ─── Right-panel enrollment card ─────────────────────────────────────────────

function EnrollmentCard({ track, settings }) {
  if (!track) {
    return (
      <div className="ip-enrollment-placeholder">
        <Sparkles size={36} className="ip-placeholder-icon" />
        <p>Select an internship track to see the program details and fee.</p>
      </div>
    )
  }

  const name = internshipDisplayName(track.name)
  const price = track.price ?? 499
  const applicationsOpen = settings.internshipApplicationsEnabled && track.applicationsOpen
  const inactive = !track.active || !settings.internshipsEnabled

  return (
    <div className="ip-enrollment-card">
      {/* Header */}
      <div className="ip-ec-header">
        <span className="ip-ec-icon-wrap"><TrackIcon name={name} size={22} /></span>
        <div>
          <span className="ip-ec-eyebrow">Selected Program</span>
          <h3 className="ip-ec-title">{name}</h3>
        </div>
      </div>

      {/* Fee */}
      <div className="ip-ec-fee-block">
        <span className="ip-ec-fee-label">Program Fee</span>
        <div className="ip-ec-fee-row">
          <span className="ip-ec-fee-amount">₹{price.toLocaleString('en-IN')}</span>
          <span className="ip-ec-fee-note">joining fee</span>
        </div>
        <div className="ip-ec-fee-total">
          <Check size={14} />
          <span>Total payable: <strong>₹{price.toLocaleString('en-IN')}</strong></span>
        </div>
      </div>

      {/* What's included */}
      <div className="ip-ec-includes">
        <span className="ip-ec-section-label">What's included</span>
        <ul className="ip-ec-list">
          {programIncludes.map(item => (
            <li key={item}><Check size={13} aria-hidden="true" />{item}</li>
          ))}
        </ul>
      </div>

      {/* Class info */}
      {track.liveClassEnabled && (
        <div className="ip-ec-class-info">
          <span className="ip-pill-badge ip-pill-badge--live">Live Classes Available</span>
          {track.date && <span className="ip-ec-class-date">{track.date}{track.startTime ? ` · ${track.startTime}` : ''}</span>}
        </div>
      )}
      {track.recordedClassesEnabled && (
        <div className="ip-ec-class-info">
          <span className="ip-pill-badge ip-pill-badge--live">Recorded Classes Available</span>
        </div>
      )}

      {/* Enrollment count */}
      {track.enrollmentCount > 0 && (
        <div className="ip-ec-enrolled">
          <Users size={13} aria-hidden="true" />
          <span>{track.enrollmentCount} student{track.enrollmentCount !== 1 ? 's' : ''} enrolled</span>
        </div>
      )}

      {/* Actions */}
      {inactive ? (
        <p className="ip-availability-notice">This internship is currently unavailable.</p>
      ) : (
        <div className="ip-ec-actions">
          <Link
            className="ip-btn ip-btn--primary"
            to={`/internships/${encodeURIComponent(track.name)}#internship-payment`}
          >
            Enroll &amp; Pay <ArrowRight size={16} aria-hidden="true" />
          </Link>
          {applicationsOpen ? (
            <a className="ip-btn ip-btn--outline" href="#internship-application">
              Apply Free <ChevronRight size={16} aria-hidden="true" />
            </a>
          ) : (
            <p className="ip-availability-notice">Applications are currently closed for this track.</p>
          )}
          <Link
            className="ip-text-link"
            to={`/internships/${encodeURIComponent(track.name)}`}
          >
            View program details <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* Share track */}
      <TrackShare track={track} />
    </div>
  )
}

function TrackShare({ track }) {
  const [copied, setCopied] = useState(false)
  const name = internshipDisplayName(track.name)
  const shareUrl = `${CANONICAL_ORIGIN}/internships/${encodeURIComponent(track.name)}`
  const shareText = `Check out the ${name} Internship at Innovix Projects: ${shareUrl}`

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl)
        setCopied(true)
        setTimeout(() => setCopied(false), 2500)
      }
    } catch {
      // Fallback
    }
  }

  return (
    <div className="ip-ec-share">
      <span className="ip-ec-section-label">Share this track</span>
      <div className="ip-share-actions">
        <a
          className="ip-share-btn ip-share-btn--wa"
          href={`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Share ${name} internship on WhatsApp`}
          title="Share on WhatsApp"
        >
          <WhatsAppIcon size={14} />
          <span>WhatsApp</span>
        </a>
        <a
          className="ip-share-btn ip-share-btn--li"
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Share ${name} internship on LinkedIn`}
          title="Share on LinkedIn"
        >
          <LinkedInIcon size={14} />
          <span>LinkedIn</span>
        </a>
        <button
          type="button"
          className={`ip-share-btn ip-share-btn--copy${copied ? ' ip-share-btn--copied' : ''}`}
          onClick={handleCopy}
          aria-label={copied ? 'Link copied to clipboard' : `Copy link to ${name} internship`}
          title="Copy public link"
        >
          {copied ? <Check size={14} aria-hidden="true" /> : <Link2 size={14} aria-hidden="true" />}
          <span>{copied ? 'Copied!' : 'Copy link'}</span>
        </button>
      </div>
    </div>
  )
}

// ─── Left panel: domain cards list ───────────────────────────────────────────

function DomainCard({ track, index, onSelect, selected, settings }) {
  const name = internshipDisplayName(track.name)
  const price = track.price ?? 499
  const inactive = !track.active || !settings.internshipsEnabled
  const closed = !settings.internshipApplicationsEnabled || !track.applicationsOpen
  const handleSelect = () => { if (!inactive) onSelect(track) }
  const handleKey = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelect() } }

  return (
    <article
      className={`ip-domain-card${selected ? ' ip-domain-card--selected' : ''}${inactive ? ' ip-domain-card--inactive' : ''}`}
      onClick={handleSelect}
      role="button"
      tabIndex={0}
      onKeyDown={handleKey}
      aria-pressed={selected}
      aria-label={`${name} internship, ₹${price.toLocaleString('en-IN')} joining fee`}
    >
      <span className="ip-dc-index">0{index + 1}</span>
      <span className="ip-dc-icon"><TrackIcon name={name} size={18} /></span>
      <div className="ip-dc-body">
        <h3 className="ip-dc-name">{name}</h3>
        {track.description && <p className="ip-dc-desc">{track.description}</p>}
        <div className="ip-dc-meta">
          <InternshipIndicators enrollmentCount={track.enrollmentCount} />
          {closed && !inactive && <span className="ip-pill-badge ip-pill-badge--closed">Closed</span>}
        </div>
      </div>
      <div className="ip-dc-fee">
        <span className="ip-dc-price">₹{price.toLocaleString('en-IN')}</span>
        <span className="ip-dc-price-label">fee</span>
      </div>
      <ChevronRight size={16} className="ip-dc-arrow" aria-hidden="true" />
    </article>
  )
}

// ─── Main exported page ───────────────────────────────────────────────────────

export default function InternshipPage() {
  const { domains: rawDomains, settings } = useSite()
  const tracks = approvedInternshipTracks(rawDomains)
  const [selectedTrack, setSelectedTrack] = useState(null)

  // Auto-select first active track if none selected and tracks are loaded
  const effectiveSelected = selectedTrack ?? (tracks.find(t => t.active && settings.internshipsEnabled) || null)

  if (!settings.internshipsEnabled) {
    return (
      <section className="ip-page">
        <div className="ip-container">
          <p className="ip-availability-notice" style={{ padding: '48px 0' }}>
            Internships are currently unavailable. Please check back soon.
          </p>
        </div>
      </section>
    )
  }

  return (
    <div className="ip-page">
      {/* ── Hero ── */}
      <section className="ip-hero" aria-label="Internship programs hero">
        <div className="ip-container ip-hero-inner">
          <div className="ip-hero-copy">
            <span className="ip-hero-eyebrow">
              <span className="ip-pulse" aria-hidden="true" />
              Innovix Projects · Internship Programs
            </span>
            <h1 className="ip-hero-heading">
              Elevate your career with<br />
              <em>mentor-led internships.</em>
            </h1>
            <p className="ip-hero-sub">
              Practical, mentor-guided internships designed to help you build real skills,
              develop a portfolio, and take confident steps toward your career.
            </p>
            <div className="ip-hero-proof">
              <span><Check size={14} aria-hidden="true" /> Hands-on learning</span>
              <span><Check size={14} aria-hidden="true" /> Mentor guidance</span>
              <span><Check size={14} aria-hidden="true" /> Completion certificate</span>
            </div>
          </div>
          <div className="ip-hero-art" aria-hidden="true">
            <div className="ip-art-orbit ip-art-orbit--1" />
            <div className="ip-art-orbit ip-art-orbit--2" />
            <div className="ip-art-core"><span>i</span></div>
            <div className="ip-art-note ip-art-note--1">
              <Sparkles size={14} />
              <div><b>Build skills</b><small>Practice with real work</small></div>
            </div>
            <div className="ip-art-note ip-art-note--2">
              <Award size={14} />
              <div><b>Earn certificate</b><small>On program completion</small></div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Benefits strip ── */}
      <section className="ip-benefits-strip" aria-label="Program benefits">
        <div className="ip-container ip-benefits-grid">
          {benefits.map(({ Icon, title, desc }) => (
            <article key={title} className="ip-benefit-item">
              <span className="ip-benefit-icon"><Icon size={20} aria-hidden="true" /></span>
              <div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ── Two-column main section ── */}
      <section className="ip-main" aria-label="Internship selection">
        <div className="ip-container ip-two-col">

          {/* LEFT — Domain list */}
          <div className="ip-left" role="region" aria-label="Available internship programs">
            <div className="ip-section-head">
              <span className="ip-eyebrow">Choose your track</span>
              <h2>Available Internship Programs</h2>
              <p>
                Select a domain that matches your interests. Each program includes practical
                project work, mentor feedback, and a completion certificate.
              </p>
            </div>

            {/* Domain pills (mobile-friendly quick select) */}
            <div className="ip-pill-group" role="group" aria-label="Quick domain selector">
              {tracks.map(track => (
                <DomainPill
                  key={track.name}
                  track={track}
                  selected={effectiveSelected?.name === track.name}
                  onSelect={setSelectedTrack}
                  settings={settings}
                />
              ))}
            </div>

            {/* Domain detail cards */}
            <div className="ip-domain-list" aria-label="Internship domain cards">
              {tracks.map((track, index) => (
                <DomainCard
                  key={track.name}
                  track={track}
                  index={index}
                  selected={effectiveSelected?.name === track.name}
                  onSelect={setSelectedTrack}
                  settings={settings}
                />
              ))}
            </div>

            {/* Learning path info */}
            <div className="ip-learning-path">
              <span className="ip-eyebrow">How it works</span>
              <div className="ip-path-steps">
                {['Videos', 'Tasks', 'Projects', 'Certificate'].map((step, i, arr) => (
                  <span key={step} className="ip-path-step">
                    <span>{step}</span>
                    {i < arr.length - 1 && <ArrowRight size={14} aria-hidden="true" className="ip-path-arrow" />}
                  </span>
                ))}
              </div>
              <p className="ip-path-desc">
                Complete required lessons to unlock tasks. Admin-reviewed tasks unlock your
                final project. Upload your project before certificate eligibility.
                Certificates are issued by Admin on completion.
              </p>
            </div>
          </div>

          {/* RIGHT — Enrollment panel */}
          <div className="ip-right" role="region" aria-label="Enrollment details" aria-live="polite">
            <div className="ip-right-sticky">
              <div className="ip-section-head ip-section-head--right">
                <span className="ip-eyebrow">Program enrollment</span>
                <h2>Your Enrollment Summary</h2>
              </div>
              <EnrollmentCard track={effectiveSelected} settings={settings} />

              {/* Trust signals */}
              <div className="ip-trust">
                <div className="ip-trust-item">
                  <CheckCircle size={15} aria-hidden="true" />
                  <span>Payment verified server-side before access is granted</span>
                </div>
                <div className="ip-trust-item">
                  <CheckCircle size={15} aria-hidden="true" />
                  <span>Admin-approved certificates issued on completion</span>
                </div>
                <div className="ip-trust-item">
                  <CheckCircle size={15} aria-hidden="true" />
                  <span>Open to students from all academic backgrounds</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Application form ── */}
      <section className="ip-apply-section" aria-label="Internship application">
        <div className="ip-container">
          <div className="ip-apply-head">
            <span className="ip-eyebrow">Get started</span>
            <h2>Apply for Your Internship</h2>
            <p>
              Tell us about yourself and your preferred track. Applications are
              reviewed and you will hear from us shortly.
            </p>
          </div>
          <InternshipForm />
        </div>
      </section>

      {/* ── Highlights: events + reviews ── */}
      <InternshipHighlights />

      {/* ── Tech news ── */}
      <TodayTechUpdate />
    </div>
  )
}
