import InternshipPage from './InternshipPage'
import ProgramsEnrollPage from './ProgramsEnrollPage'
import { approvedInternshipTracks, internshipDisplayName } from './approved-internships.js'
import InnovixAiPromo from './InnovixAiPromo'
import { InternshipFee, InternshipDetail } from './InternshipCourse'
import { InternshipIndicators } from './InternshipIndicators'
import InternshipHighlights from './InternshipHighlights'
import { SiteProvider, AvailabilityNotice } from './SiteConfiguration'
import { useSite } from './site-context'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BrowserRouter, Link, Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, Award, Check, ChevronRight, Code2, Layers3, MoveUpRight, Play, Search, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { domains, contactConfig } from './data'
import { CourseAutocomplete, DemoLink, DemoSection, FAQ, FormField, Layout, Price, ProjectCard, SectionHeading, StudentJourney, Toast, ValueSection, WhatsAppButton } from './components'
import { apiFetch, submitPublic } from './api'
import { AdminApp } from './Admin'
import { StudentSessionProvider, RequireStudent } from './StudentSession'
import { StudentLogin, StudentRegistration, StudentForgotPassword, StudentResetPassword } from './StudentAuth'
import { StudentDashboard, StudentRecordedClasses } from './StudentDashboard'
import { ContentCreationCard } from './ContentCreation'
import { TechNewsPage, TechNewsDetail, TodayTechUpdate } from './TechNews'
import { PhoneField } from './PhoneField'
import { BuildProject } from './BuildProject'
import { StudentTasks, StudentCertificates } from './StudentLearning'
import { VerifyCertificate } from './CertificatePages'
import { NewsHub } from './NewsHub'
import { InternshipForm } from './InternshipForm'
import { ContactForm } from './ContactForm'
import { normalizePhone } from '../shared/phone'
import { AboutPage, HomeInternship, InternshipDomains, PricingSection } from './PublicSections'
import './index.css'
import './phone.css'
import './public-sections.css'

function useProjectCatalog() {
  const { settings } = useSite()
  const [catalog, setCatalog] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    apiFetch('/projects').then((items) => {
      if (!Array.isArray(items)) throw new Error('Invalid projects response')
      if (active) setCatalog(items)
    }).catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [attempt, settings])
  return { catalog, error, loading, retry: () => { setLoading(true); setError(''); setAttempt((value) => value + 1) } }
}

function Home() {
  const { homepage, settings, services } = useSite()
  const { catalog, error } = useProjectCatalog()
  const featuredProjects = catalog.filter((project) => project.featured || project.trending).slice(0, 4)
  return <>
    <section className="hero"><div className="container hero-grid"><div className="hero-copy"><div className="kicker"><span className="pulse-dot" /> Internships, practical learning, and projects</div><h1>{homepage.heroHeading}<br /><em>{homepage.heroHighlight}</em></h1><p className="hero-lede">{homepage.heroSubtitle}</p><div className="hero-actions"><a className="button button-dark button-large" href="/internships#internship-application">{homepage.primaryCta} <ArrowRight size={18} /></a><Link className="button button-light button-large" to="/projects">Explore Projects <ArrowRight size={17} /></Link></div><div className="hero-proof"><span><Check size={15} /> Hands-on learning</span><span><Check size={15} /> Technical guidance</span><span><Check size={15} /> Portfolio development</span></div></div><div className="hero-art"><div className="hero-art-top"><span>INNOVIX / 01</span><span>LEARNING LAB</span></div><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-core"><span>i</span></div><div className="art-note note-one"><Sparkles size={16} /><div><b>Learn by doing</b><small>Practice with meaningful work</small></div></div><div className="art-note note-two"><Award size={16} /><div><b>Grow your skills</b><small>Guidance for your next step</small></div></div><div className="hero-float-card float-ai"><span>INTERNSHIPS</span><b>Explore your track</b><small>Build + learn + grow</small></div><div className="hero-float-card float-sec"><span>PROJECTS</span><b>Practical exposure</b><small>Academic and real-time work</small></div><span className="art-tag">LEARN → BUILD → GROW</span></div></div></section>
    <HomeInternship />
    <section className="section container"><SectionHeading eyebrow="Innovix Projects" title="Support for your next step." description={homepage.aboutSummary} /><div className="about-service-grid">{services.map((service, index) => <article key={service._id || index}><Code2 /><h3>{service.title}</h3><p>{service.description}</p></article>)}</div></section>
    <TodayTechUpdate />
    <InternshipDomains />
    <section className="section container"><SectionHeading eyebrow="Domains and technologies" title="Explore the areas we work in." description="Find a direction that fits your interests, from software and data to security and connected systems." action={<Link className="text-link" to="/domains">Browse all domains <ArrowRight size={16} /></Link>} /><div className="domain-grid">{domains.slice(0, 6).map((domain) => <Link className={`domain-card domain-${domain.tone}`} to={`/projects?domain=${encodeURIComponent(domain.name)}`} key={domain.name}><span className="domain-symbol" aria-hidden="true" /><span><b>{domain.name}</b><small>Explore projects</small></span><MoveUpRight size={17} /></Link>)}</div></section>
    {settings.projectsEnabled ? <section className="section section-tint"><div className="container"><SectionHeading eyebrow="Academic and technical projects" title="Ideas that move you forward." description="Explore MongoDB-backed projects with clear descriptions, technical details, support, and saved prices. Projects start from ₹2,999." action={<Link className="button button-outline" to="/projects">View all projects <ArrowRight size={16} /></Link>} /><div className="project-grid">{featuredProjects.map((project) => <ProjectCard project={project} key={project.slug} />)}</div></div></section> : <AvailabilityNotice>Projects are currently unavailable. Please check back soon.</AvailabilityNotice>}
    {settings.projectsEnabled && <PricingSection />}
    <section className="trust-strip"><div className="container trust-inner"><span>Practical learning for your next chapter</span><div><span><Users size={17} /> Multiple internship roles</span><span><Code2 size={17} /> Real-time project exposure</span><span><ShieldCheck size={17} /> Guidance along the way</span></div></div></section>
    <StudentJourney />
    <ValueSection />
    {settings.projectsEnabled && <DemoSection projects={catalog.filter((project) => project.demoUrl).slice(0, 3).length ? catalog.filter((project) => project.demoUrl).slice(0, 3) : catalog.slice(0, 3)} />}
    {error && <p className="container catalog-error">Projects could not be loaded right now.</p>}
    {settings.projectsEnabled && <FinderPreview />}
    {settings.customRequestsEnabled && <BuildCta />}
    <section className="section container faq-section"><SectionHeading eyebrow="Questions, answered" title="The useful stuff, upfront." /><FAQ /></section>
    <Testimonials />
    <Contact />
  </>
}

function FinderPreview() { return <section className="finder-preview"><div className="container finder-grid"><div><span className="eyebrow">Not sure where to start?</span><h2>Find your perfect project in four thoughtful steps.</h2><p>Tell us what you are studying, what you want to learn, and where you want to go next. We will point you in the right direction.</p><Link className="button button-dark" to="/project-finder">Start the finder <ArrowRight size={17} /></Link></div><div className="finder-visual"><div className="finder-progress"><span className="active" /><span className="active" /><span /><span /></div><div className="finder-question"><small>STEP 02 / 04</small><b>What are you excited to explore?</b><div className="finder-options"><span>Artificial Intelligence <Check size={14} /></span><span>Full Stack Development</span><span>Data Science</span></div></div></div></div></section> }
function BuildCta() { return <section className="build-cta"><div className="container build-inner"><div><span className="eyebrow">Your idea, your edge</span><h2>Have your own idea?<br /><em>Let's build it.</em></h2><p>Bring us the rough sketch, the half-formed thought, or the big ambitious brief. We will help you turn it into something real.</p><Link className="button button-light" to="/build-your-project">Share your idea <MoveUpRight size={17} /></Link></div><div className="build-stamp"><span>INNOVIX</span><b>IDEAS<br />IN<br /><em>MOTION</em></b><span>EST. 2026</span></div></div></section> }
function Testimonials() {
  const { settings } = useSite()
  const [items, setItems] = useState([])
  const [active, setActive] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let mounted = true
    apiFetch('/testimonials').then((data) => { if (mounted) setItems(Array.isArray(data) ? data : []) }).catch((requestError) => { if (mounted) setError(requestError.message) }).finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [])
  if (!settings.testimonialsEnabled) return null
  if (loading) return <section className="section testimonial-section"><div className="container" role="status">Loading testimonials...</div></section>
  if (error) return <section className="section testimonial-section"><div className="container" role="status">Student stories are unavailable right now.</div></section>
  if (!items.length) return <section className="section testimonial-section"><div className="container testimonial-empty"><span className="eyebrow">Reviews and testimonials</span><h2>Student stories are coming soon.</h2><p>Published reviews from students will appear here when they are available. In the meantime, explore the internship program or ask us about a project.</p><div><Link className="button button-dark" to="/internships">Explore Internships <ArrowRight size={16} /></Link><Link className="button button-outline" to="/contact">Contact Us <ArrowRight size={16} /></Link></div></div></section>
  const item = items[active % items.length]
  return <section className="section testimonial-section"><div className="container testimonial-grid"><div><span className="eyebrow">Reviews and testimonials</span><h2>Hear from students who learned and built with Innovix.</h2><div className="testimonial-controls"><button onClick={() => setActive((active + items.length - 1) % items.length)} aria-label="Previous testimonial">â†</button><button onClick={() => setActive((active + 1) % items.length)} aria-label="Next testimonial">→</button></div></div><blockquote><span className="quote-mark">â€œ</span><p>{item.review}</p><footer><b>{item.studentName}</b><span>{[item.course, item.college].filter(Boolean).join(' Â· ')}</span></footer></blockquote></div></section>
}
function ProjectsPage() { const { catalog, error, loading, retry } = useProjectCatalog(); const [searchParams, setSearchParams] = useSearchParams(); const [compare, setCompare] = useState([]); const search = searchParams.get('search') || ''; const domain = searchParams.get('domain') || 'All domains'; const type = searchParams.get('type') || 'All projects'; const level = searchParams.get('level') || 'All levels'; const sort = searchParams.get('sort') || 'Most Popular'; const updateFilters = (next) => setSearchParams({ search, domain, type, level, sort, ...next }); const searchableProjects = useMemo(() => catalog.filter((project) => `${project.title} ${project.domain} ${(project.technologies || []).join(' ')} ${project.projectType} ${project.level} ${project.description}`.toLowerCase().includes(search.toLowerCase())), [catalog, search]); const filtered = useMemo(() => { const result = searchableProjects.filter((project) => (domain === 'All domains' || project.domain === domain) && (type === 'All projects' || project.projectType === type) && (level === 'All levels' || project.level === level)); return [...result].sort((a, b) => sort === 'Newest' ? Number(b.newProject) - Number(a.newProject) : sort === 'Beginner Friendly' ? Number(b.level === 'Beginner') - Number(a.level === 'Beginner') : Number(b.popular) - Number(a.popular)) }, [domain, level, searchableProjects, sort, type]); const fallback = catalog.filter((project) => project.popular || project.trending).slice(0, 3); const toggleCompare = (project) => setCompare((items) => items.some((item) => item.slug === project.slug) ? items.filter((item) => item.slug !== project.slug) : items.length < 3 ? [...items, project] : items); const clearFilters = () => setSearchParams({}); return <section className="section marketplace"><div className="container"><div className="page-intro"><span className="eyebrow">The Innovix library</span><h1>Find the Right Project<br /><em>for Your Final Year.</em></h1><p>Search, filter, and compare projects based on your interests, technical skills, project type, and technical skills.</p></div><div className="market-tools"><label className="market-search"><Search size={18} /><input value={search} onChange={(event) => updateFilters({ search: event.target.value })} placeholder="Search by title, technology, domain, or keyword..." /></label><select value={domain} onChange={(event) => updateFilters({ domain: event.target.value })}><option>All domains</option>{[...new Set([...domains.map((item) => item.name), ...catalog.map((project) => project.domain)])].map((name) => <option key={name}>{name}</option>)}</select><select value={sort} onChange={(event) => updateFilters({ sort: event.target.value })}><option>Most Popular</option><option>Newest</option><option>Beginner Friendly</option></select></div><div className="active-filters">{[domain !== 'All domains' && domain, type !== 'All projects' && type, level !== 'All levels' && level].filter(Boolean).map((filter) => <button key={filter} onClick={clearFilters}>{filter} Ã—</button>)}{(domain !== 'All domains' || type !== 'All projects' || level !== 'All levels' || search) && <button className="clear-filter" onClick={clearFilters}>Clear all</button>}</div>{error && <div className="catalog-error" role="alert">Projects could not be loaded: {error} <button type="button" onClick={retry}>Retry</button></div>}{loading && <p role="status">Loading projects...</p>}<div className="market-layout"><aside className="filters"><div className="filter-title">Refine your search <span>{filtered.length} found</span></div><p className="filter-label">Project type</p>{['All projects', 'Mini Project', 'Final Year Project', 'Real-Time Project'].map((item) => <button key={item} className={type === item ? 'filter-active' : ''} onClick={() => updateFilters({ type: item })}>{item}<span>{item === 'All projects' ? catalog.length : catalog.filter((project) => project.projectType === item).length}</span></button>)}<p className="filter-label">Skill level</p>{['All levels', 'Beginner', 'Intermediate', 'Advanced'].map((item) => <button key={item} className={level === item ? 'filter-active' : ''} onClick={() => updateFilters({ level: item })}>{item}</button>)}<Link className="compare-link" to="/compare">Compare selected {compare.length > 0 && `(${compare.length})`} <ArrowRight size={15} /></Link></aside><div className="results"><div className="results-top"><span><b>{filtered.length}</b> Projects Found</span><span className="result-note">Project prices are shown on each card</span></div>{loading || error ? null : filtered.length ? <div className="project-grid">{filtered.map((project) => <ProjectCard project={project} onCompare={toggleCompare} compared={compare.some((item) => item.slug === project.slug)} key={project.slug} />)}</div> : <><div className="empty-state"><Search size={28} /><h3>{catalog.length ? "We couldn't find an exact match." : "No published projects yet."}</h3><p>{catalog.length ? "Try clearing the filters or ask Innovix for a tailored direction." : "Check back soon for new projects."}</p><div className="empty-actions"><Link className="button button-dark" to="/projects">Browse All Projects</Link><WhatsAppButton compact /></div></div><div className="project-grid fallback-grid">{fallback.map((project) => <ProjectCard project={project} key={project.slug} />)}</div></>}</div></div>{compare.length > 0 && <Link className="compare-bar" to="/compare"><span><Check size={16} /> {compare.length} selected for comparison</span><b>Open compare <ArrowRight size={16} /></b></Link>}</div></section> }

function ProjectDetail() {
  const { settings } = useSite()
  const { slug } = useParams()
  const [project, setProject] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => { let active = true; apiFetch(`/projects/${encodeURIComponent(slug)}`).then((item) => { if (active) setProject(item) }).catch(() => { if (active) setProject(null) }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [slug, settings])
  useEffect(() => { if (project && window.location.hash === '#demo') requestAnimationFrame(() => document.getElementById('demo')?.scrollIntoView()) }, [project])
  if (loading) return <section className="section container">Loading project...</section>
  if (!project) return <NotFound />
  return <><section className="detail-hero"><div className="container detail-grid"><div className="detail-image"><img src={project.image} alt={project.title} /><DemoLink project={project}><Play size={15} fill="currentColor" /> Preview project</DemoLink></div><div className="detail-copy"><Link className="back-link" to="/projects">â† Back to projects</Link><div className="card-meta"><span>{project.domain}</span><span>{project.level}</span></div><h1>{project.title}</h1><p>{project.fullDescription || project.description}</p><div className="detail-facts"><span><Layers3 size={17} /> {project.projectType}</span><span><ClockIcon /> Self-paced guidance</span></div><div className="detail-buy"><Price amount={project.price} /><small>One-time project access</small><div>{project.available !== false && settings.projectEnquiriesEnabled ? <Link className="button button-dark" to={`/projects/${project.slug}/enquire`}>Get this project <ArrowRight size={16} /></Link> : <p className="availability-notice">Currently Unavailable</p>}{project.available !== false && settings.projectEnquiriesEnabled && <WhatsAppButton compact />}</div></div></div></div></section><section className="section container detail-content"><div className="detail-main"><SectionHeading eyebrow="Project overview" title="Build something that teaches you back." /><p className="large-copy">{project.fullDescription || project.description} With a guided structure, you can focus on understanding the decisions behind the build and confidently explain your work when it matters.</p><div className="detail-section"><h3>What you will build</h3><div className="feature-list">{(project.features || []).map((feature) => <span key={feature}><Check size={16} />{feature}</span>)}</div></div><div className="detail-section"><h3>Project modules</h3><div className="module-grid">{(project.modules || []).map((module, index) => <div key={module}><span>0{index + 1}</span><b>{module}</b><small>Guided implementation</small></div>)}</div></div><div className="detail-section" id="demo"><h3>Project demo</h3>{project.demoUrl ? <DemoLink project={project} className="button button-outline">Open demo <Play size={15} /></DemoLink> : <p>Demo Coming Soon</p>}</div></div><aside className="receive-card"><span className="eyebrow">Included with your project</span><h3>Everything you need to finish with confidence.</h3>{['Complete source code', 'Project documentation', 'PPT presentation support', 'Installation guidance', 'Program output video', 'Viva preparation', 'Project explanation', 'Technical support'].map((item) => <span key={item}><Check size={15} />{item}</span>)}<hr /><Price amount={project.price} />{project.available !== false && settings.projectEnquiriesEnabled ? <Link className="button button-dark" to={`/projects/${project.slug}/enquire`}>Get started <ArrowRight size={16} /></Link> : <p className="availability-notice">Currently Unavailable</p>}<Link className="text-link" to="/build-your-project">Need it customized? <ChevronRight size={14} /></Link></aside></section></>
}
function ProjectEnquiry() {
  const { settings } = useSite()
  const { slug } = useParams()
  const emailRef = useRef(null)
  const countryRef = useRef(null)
  const phoneRef = useRef(null)
  const degreeRef = useRef(null)
  const collegeRef = useRef(null)
  const messageRef = useRef(null)
  const [project, setProject] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { let active = true; apiFetch(`/projects/${encodeURIComponent(slug)}`).then((item) => { if (active) setProject(item) }).catch(() => { if (active) setProject(null) }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [slug, settings])
  const focusNextOnEnter = (event, nextRef) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      nextRef.current?.focus()
    }
  }
  const submit = async (event) => {
    event.preventDefault()
    if (sending || sent) return
    const form = event.currentTarget
    const details = Object.fromEntries(new FormData(form))
    setSending(true)
    setError('')
    try {
      await submitPublic('/enquiries', { ...details, ...normalizePhone(details.phoneCountry, details.phone, true), project: project._id })
      form?.reset()
      setSent(true)
    } catch (requestError) {
      setError(requestError.message || 'Your enquiry could not be sent. Please try again.')
    } finally {
      setSending(false)
    }
  }
  if (loading) return <section className="section container">Loading project...</section>
  if (!project) return <NotFound />
  if (project.available === false || !settings.projectEnquiriesEnabled) return <AvailabilityNotice>This project is currently unavailable.</AvailabilityNotice>
  return <section className="section container build-page"><div className="page-intro"><Link className="back-link" to={`/projects/${project.slug}`}>â† Back to project</Link><span className="eyebrow">Project enquiry</span><h1>Get {project.title}</h1><p><Price amount={project.price} /> Â· Tell us how to reach you and we will help you get started.</p></div><form className="form-card wide-form" onSubmit={submit} onKeyDown={(event) => { if (event.key === 'Enter' && event.target.tagName !== 'TEXTAREA' && event.target.tagName !== 'BUTTON') event.preventDefault() }}><div className="form-two"><FormField label="Student name" name="studentName" required onKeyDown={(event) => focusNextOnEnter(event, emailRef)} /><FormField label="Email address" name="email" type="email" required ref={emailRef} onKeyDown={(event) => focusNextOnEnter(event, countryRef)} /></div><div className="form-two"><PhoneField required countryRef={countryRef} ref={phoneRef} onCountryKeyDown={(event) => focusNextOnEnter(event, phoneRef)} onPhoneKeyDown={(event) => focusNextOnEnter(event, degreeRef)} /><FormField label="Degree / Course" name="degreeCourse" ref={degreeRef} onKeyDown={(event) => focusNextOnEnter(event, collegeRef)} /></div><FormField label="College" name="college" ref={collegeRef} onKeyDown={(event) => focusNextOnEnter(event, messageRef)} /><FormField label="Message" name="message" as="textarea" rows="4" ref={messageRef} /><button className="button button-dark" type="submit" disabled={sending || sent}>{sending ? 'Sending...' : sent ? 'Enquiry sent' : 'Send Enquiry'} <ArrowRight size={16} /></button>{sent && <Toast>Thank you! Your enquiry has been received.</Toast>}{error && <Toast>{error}</Toast>}</form></section>
}

function ClockIcon() { return <span className="clock-icon">â—·</span> }

function Finder() {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState({ course: '', domain: '', level: '', projectType: '' })
  const steps = [
    { label: 'Your Degree / Course' },
    { label: 'What are you interested in?', options: [...domains.slice(0, 7).map((domain) => domain.name), 'Not Sure â€” Help Me Choose'] },
    { label: 'Your Current Skill Level', options: ['Beginner', 'Intermediate', 'Advanced', 'Not Sure â€” Help Me Choose'] },
    { label: 'What type of project do you need?', options: ['Mini Project', 'Final Year Project', 'Real-Time Project', 'Not Sure â€” Help Me Choose'] },
  ]
  const current = steps[step]
  const choose = (key, value) => { setAnswers((previous) => ({ ...previous, [key]: value })); if (step < steps.length - 1) setStep(step + 1) }
  const restart = () => { setAnswers({ course: '', domain: '', level: '', projectType: '' }); setStep(0) }
  const { catalog } = useProjectCatalog(); const recommendationPool = catalog.filter((project) => (!answers.domain || answers.domain === 'Not Sure â€” Help Me Choose' || project.domain === answers.domain) && (!answers.level || answers.level === 'Not Sure â€” Help Me Choose' || project.level === answers.level) && (!answers.projectType || answers.projectType === 'Not Sure â€” Help Me Choose' || project.projectType === answers.projectType))
  const recommended = (recommendationPool.length ? recommendationPool : catalog.filter((project) => project.popular || project.trending)).slice(0, 3)
  const complete = step === steps.length - 1 && answers.projectType
  return <section className="section finder-page"><div className="container"><div className="finder-shell"><div className="finder-side"><span className="eyebrow">Project finder</span><h1>Find the work that feels like yours.</h1><p>Four quick choices. A shortlist made around your next step.</p><div className="finder-welcome"><b>Students from all academic backgrounds are welcome.</b><span>Tell us what you're studying and we'll help you find a suitable project based on your interests and skill level.</span></div><div className="finder-steps">{steps.map((item, index) => <div className={index === step ? 'current' : index < step ? 'done' : ''} key={item.label}><span>{index < step ? <Check size={14} /> : `0${index + 1}`}</span>{item.label}</div>)}</div></div><div className="finder-main"><div className="finder-main-head"><span>STEP 0{step + 1} / 04</span><span>{current.label}</span></div>{step === 0 ? <><h2>What are you studying?</h2><p className="finder-helper">Type your degree, course or department.</p><CourseAutocomplete value={answers.course} onChange={(value) => setAnswers((previous) => ({ ...previous, course: value }))} /><p className="finder-open-note">Any academic background is welcome.</p><button className="button button-dark finder-next" onClick={() => setStep(1)} disabled={!answers.course.trim()}>Continue <ArrowRight size={16} /></button></> : <><h2>{current.label}</h2><div className="choice-grid">{current.options.map((option) => <button className={answers[['', 'domain', 'level', 'projectType'][step]] === option ? 'choice selected' : 'choice'} onClick={() => choose(['', 'domain', 'level', 'projectType'][step], option)} key={option}>{option}<ArrowRight size={16} /></button>)}</div>{step > 0 && <button className="back-button" onClick={() => setStep(step - 1)}>â† Previous question</button>}</>}</div></div>{complete && <div className="recommendations"><SectionHeading eyebrow="Your shortlist" title={answers.course ? `Recommended for ${answers.course.trim()} students` : 'Projects Recommended For You'} description="Selected based on your interests, skill level and project type." /><div className="project-grid">{recommended.map((project) => <ProjectCard project={project} key={project.slug} />)}</div><div className="finder-result-actions"><button className="button button-outline" onClick={restart}>Start again</button><Link className="button button-dark" to="/projects">View all projects <ArrowRight size={16} /></Link></div><div className="finder-custom-cta"><div><b>Can't find the project you're looking for?</b><span>Tell us your idea and we'll help you plan it.</span></div><Link className="button button-light" to="/build-your-project">Build Your Own Project <ArrowRight size={16} /></Link></div></div>}</div></section>
}
function DomainsPage() { return <section className="section container"><div className="page-intro"><span className="eyebrow">Browse by domain</span><h1>Choose a direction.<br />Keep your options open.</h1><p>Explore the technologies and problem spaces that make you curious.</p></div><div className="domain-directory">{domains.map((domain) => <Link to={`/projects?domain=${encodeURIComponent(domain.name)}`} className={`domain-directory-card domain-${domain.tone}`} key={domain.name}><span className="domain-symbol" aria-hidden="true" /><b>{domain.name}</b><span>{domain.count} project ideas <ArrowRight size={15} /></span></Link>)}</div></section> }
export function Internships() {
  return <InternshipPage />
}
function About() { return <AboutPage /> }
function Contact() { const { settings } = useSite(); return <section className="section container contact-page"><div className="contact-intro"><span className="eyebrow">Letâ€™s talk</span><h1>Bring us your question,<br /><em>idea, or next step.</em></h1><p>Whether you are browsing your first idea or already know what you need, we are here to make the next move clearer.</p><div className="contact-details"><span><b>Email</b><a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a></span><span><b>Phone / WhatsApp</b><a href={`tel:+${settings.supportPhone.replace(/\D/g, '')}`}>{settings.supportPhone}</a></span><span><b>Hours</b>{contactConfig.hours}</span></div></div><ContactForm /></section> }function Compare() { const { catalog } = useProjectCatalog(); const [selected, setSelected] = useState([]); return <section className="section container compare-page"><div className="page-intro"><span className="eyebrow">Make a clear choice</span><h1>Compare projects.</h1><p>Put up to three ideas side by side and see which one fits your next move. See each project for its price.</p></div><div className="compare-select"><span>Choose projects to compare:</span>{catalog.slice(0, 6).map((project) => <button className={selected.some((item) => item.slug === project.slug) ? 'selected' : ''} key={project.slug} onClick={() => setSelected((items) => items.some((item) => item.slug === project.slug) ? items.filter((item) => item.slug !== project.slug) : items.length < 3 ? [...items, project] : items)}>{project.title}</button>)}</div><div className="compare-selected-grid">{selected.map((project) => <article key={project.slug}><img src={project.image} alt="" /><div><b>{project.title}</b><span>{project.domain} Â· {project.level}</span><Price amount={project.price} /></div></article>)}</div><div className="compare-table"><div className="compare-row compare-head"><span>Project detail</span>{selected.map((project) => <b key={project.slug}>{project.title}</b>)}</div>{[['Domain', 'domain'], ['Technology', 'technologies'], ['Difficulty', 'level'], ['Project type', 'projectType'], ['Source code', null], ['Documentation', null], ['PPT support', null], ['Viva support', null], ['Demo', null], ['Price', 'price']].map(([label, key]) => <div className="compare-row" key={label}><span>{label}</span>{selected.map((project) => <span key={project.slug}>{key === 'price' ? <Price amount={project.price} /> : key ? Array.isArray(project[key]) ? project[key].join(', ') : project[key] : <Check className="table-check" size={17} />}</span>)}</div>)}</div></section> }
function NotFound() { return <section className="section container not-found"><span className="eyebrow">404</span><h1>That page took a different path.</h1><p>Letâ€™s get you back to projects that are going somewhere.</p><Link className="button button-dark" to="/projects">Browse projects <ArrowRight size={16} /></Link></section> }
function FAQPage() { return <section className="section container faq-page"><div className="page-intro"><span className="eyebrow">Support, upfront</span><h1>Questions, answered.</h1><p>Everything you need to know before choosing your next project.</p></div><FAQ /></section> }
function App() { return <BrowserRouter><SiteProvider><StudentSessionProvider><InnovixAiPromo /><Routes><Route path="/student/tasks" element={<Layout><RequireStudent><StudentTasks /></RequireStudent></Layout>} /><Route path="/student/certificates" element={<Layout><RequireStudent><StudentCertificates /></RequireStudent></Layout>} /><Route path="/verify" element={<Layout><VerifyCertificate /></Layout>} /><Route path="/verify/:certificateId" element={<Layout><VerifyCertificate /></Layout>} /><Route path="/forgot-password" element={<Layout><StudentForgotPassword /></Layout>} /><Route path="/reset-password" element={<Layout><StudentResetPassword /></Layout>} /><Route path="/student" element={<Layout><RequireStudent><StudentDashboard /></RequireStudent></Layout>} /><Route path="/student/internship" element={<Layout><RequireStudent><StudentDashboard internshipOnly /></RequireStudent></Layout>} /><Route path="/student/recorded-classes" element={<Layout><RequireStudent><StudentRecordedClasses /></RequireStudent></Layout>} /><Route path="/news" element={<Layout><NewsHub /></Layout>} /><Route path="/tech-news" element={<Layout><TechNewsPage /></Layout>} /><Route path="/tech-news/:id" element={<Layout><TechNewsDetail /></Layout>} /><Route element={<AdminApp />} path="/admin/*" /><Route element={<Layout><Home /></Layout>} path="/" /><Route element={<Layout><ProjectsPage /></Layout>} path="/projects" /><Route element={<Layout><ProjectDetail /></Layout>} path="/projects/:slug" /><Route element={<Layout><ProjectEnquiry /></Layout>} path="/projects/:slug/enquire" /><Route element={<Layout><DomainsPage /></Layout>} path="/domains" /><Route element={<Layout><ProgramsEnrollPage /></Layout>} path="/programs/enroll" /><Route element={<Layout><ProgramsEnrollPage /></Layout>} path="/programs" /><Route element={<Layout><Internships /></Layout>} path="/internships" /><Route element={<Layout><InternshipDetail /></Layout>} path="/internships/:domain" /><Route element={<Layout><About /></Layout>} path="/about" /><Route element={<Layout><Contact /></Layout>} path="/contact" /><Route element={<Layout><Finder /></Layout>} path="/project-finder" /><Route element={<Layout><Compare /></Layout>} path="/compare" /><Route element={<Layout><BuildProject /></Layout>} path="/build-your-project" /><Route element={<Layout><FAQPage /></Layout>} path="/faq" /><Route element={<Layout><StudentLogin /></Layout>} path="/login" /><Route element={<Layout><StudentRegistration /></Layout>} path="/register" /><Route element={<Layout><NotFound /></Layout>} path="*" /></Routes></StudentSessionProvider></SiteProvider></BrowserRouter> }
export default App
