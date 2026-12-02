import './news-hub.css'
import { NotificationCenter } from './NotificationCenter'
import { LearnDiscover } from './LearnDiscover'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Award, BookOpen, Check, ChevronDown, ChevronRight, Code2, Compass, FileText, Hammer, Menu, MessageCircle, Play, Search, Share2, ShieldCheck, Sparkles, Target, Wrench, X } from 'lucide-react'
import { useState } from 'react'
import { useSite } from './site-context'
import { PublicContent } from './SiteConfiguration'
import { StudentNav } from './StudentSession'
import { ThemeSelector } from './ThemeSelector'
import innovixLogo from './assets/innovix-logo.png.png'

export function Logo() {
  return <Link className="logo" to="/"><img className="logo-image" src={innovixLogo} alt="Innovix Projects logo" /><span>innovix<span className="logo-muted">projects</span></span></Link>
}

export function InstagramIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

export function LinkedInIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 8.76a1.65 1.65 0 1 0 0-3.3 1.65 1.65 0 0 0 0 3.3m1.4 9.74v-8.37H5.06v8.37z" />
    </svg>
  )
}

export function WhatsAppIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 0 0-3.48-8.413z" />
    </svg>
  )
}

export function YouTubeIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  )
}

export function FacebookIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  )
}

const GENERAL_WHATSAPP_MESSAGE = `Hi Innovix Projects! 👋\n\nI'm interested in learning more about your internships, training courses, academic projects, and placement assistance.\n\nCould you please share the available programs, pricing, eligibility, and other relevant details?\n\nLooking forward to your response. Thank you!`

export function WhatsAppButton({ compact = false, text = GENERAL_WHATSAPP_MESSAGE }) {
  const { settings } = useSite()
  const encoded = encodeURIComponent(text)
  return <a className={compact ? 'whatsapp whatsapp-compact' : 'whatsapp'} href={`https://wa.me/${settings.whatsapp}?text=${encoded}`} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"><WhatsAppIcon size={compact ? 17 : 21} />{!compact && <span>Chat with us</span>}</a>
}

export function Navbar() {
  const { settings } = useSite()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const submitSearch = (event) => { if (event.key === 'Enter' && query.trim()) { navigate(`/projects?search=${encodeURIComponent(query.trim())}`); setOpen(false) } }
  return <header className="site-header"><div className="container nav-wrap"><Logo /><label className="search-box"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={submitSearch} placeholder="Search projects, skills, domains..." aria-label="Search projects" /><kbd>↵</kbd></label><nav id="primary-navigation" aria-label="Main navigation" className={open ? 'main-nav open' : 'main-nav'}><NavLink to="/about" onClick={() => setOpen(false)}>About</NavLink>{settings.programsEnabled !== false && <NavLink to="/programs/enroll" onClick={() => setOpen(false)}>Programs</NavLink>}{settings.internshipsEnabled && <NavLink to="/internships" onClick={() => setOpen(false)}>Internships</NavLink>}<NavLink to="/domains" onClick={() => setOpen(false)}>Domains</NavLink>{settings.projectsEnabled && <NavLink to="/projects" onClick={() => setOpen(false)}>Projects</NavLink>}{settings.newsEnabled && <NavLink className="header-news" to="/news" onClick={() => setOpen(false)}>News</NavLink>}<NavLink to="/contact" onClick={() => setOpen(false)}>Contact</NavLink><div className="mobile-auth"><StudentNav onNavigate={() => setOpen(false)} /></div></nav><div className="desktop-auth"><StudentNav /></div><ThemeSelector /><NotificationCenter /><button className="menu-button" onClick={() => setOpen(!open)} aria-label="Toggle navigation" aria-expanded={open} aria-controls="primary-navigation">{open ? <X /> : <Menu />}</button></div></header>
}

export function Footer() {
  const { settings } = useSite()
  // Resolve Instagram: if DB is default or generic instagram.com, fall back to official handle
  const isGenericInstagram = !settings.instagramUrl || ['https://instagram.com', 'https://www.instagram.com', 'https://instagram.com/', 'https://www.instagram.com/'].includes(settings.instagramUrl.trim())
  const instagram = isGenericInstagram ? 'https://www.instagram.com/innovix_projects/' : settings.instagramUrl
  // Only display LinkedIn once an official Innovix Projects company page is configured (hide generic homepage)
  const isGenericLinkedIn = !settings.linkedinUrl || ['https://linkedin.com', 'https://www.linkedin.com', 'https://linkedin.com/', 'https://www.linkedin.com/'].includes(settings.linkedinUrl.trim())
  const hasValidLinkedIn = !isGenericLinkedIn && settings.linkedinUrl.trim().length > 0
  const hasValidYouTube = Boolean(settings.youtubeUrl && settings.youtubeUrl.trim().length > 0)
  const hasValidFacebook = Boolean(settings.facebookUrl && settings.facebookUrl.trim().length > 0)
  const hasWhatsApp = Boolean(settings.whatsapp)

  return <footer className="footer"><div className="container footer-grid"><div><Logo /><p className="footer-intro">Turning Ideas into Innovation.<br />A clearer path from student project to confident career.</p><div className="socials">{instagram && <a href={instagram} target="_blank" rel="noopener noreferrer" aria-label="Innovix Projects on Instagram"><InstagramIcon size={17} /></a>}{hasValidLinkedIn && <a href={settings.linkedinUrl} target="_blank" rel="noopener noreferrer" aria-label="Innovix Projects on LinkedIn"><LinkedInIcon size={17} /></a>}{hasValidYouTube && <a href={settings.youtubeUrl} target="_blank" rel="noopener noreferrer" aria-label="Innovix Projects on YouTube"><YouTubeIcon size={17} /></a>}{hasValidFacebook && <a href={settings.facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Innovix Projects on Facebook"><FacebookIcon size={17} /></a>}{hasWhatsApp && <a href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(GENERAL_WHATSAPP_MESSAGE)}`} target="_blank" rel="noopener noreferrer" aria-label="Chat with Innovix Projects on WhatsApp"><WhatsAppIcon size={17} /></a>}</div></div><div><p className="footer-label">Explore</p><Link to="/projects">Projects</Link><Link to="/domains">Domains</Link>{settings.programsEnabled !== false && <Link to="/programs/enroll">Programs &amp; Enrollment</Link>}{settings.internshipsEnabled && <Link to="/internships">Internships</Link>}{settings.newsEnabled && <Link to="/news">News</Link>}{settings.newsEnabled && settings.techNewsEnabled && <Link to="/tech-news">Daily Tech News</Link>}<Link to="/project-finder">Find my project</Link></div><div><p className="footer-label">Company</p><Link to="/about">About Innovix</Link><Link to="/contact">Contact</Link><Link to="/faq">FAQ</Link>{settings.certificateVerificationEnabled && <Link to="/verify">Verify Certificate</Link>}<Link to="/build-your-project">Build your idea</Link></div><div><p className="footer-label">Stay in the loop</p><p className="footer-small">Get project inspiration, new domain drops, and career tips.</p><div className="subscribe"><input placeholder="Your email" aria-label="Email for updates" /><button aria-label="Subscribe"><ArrowUpRight size={17} /></button></div></div></div><div className="container footer-bottom"><span>© 2026 Innovix Projects. All Rights Reserved.</span><span>Made for ambitious student builders.</span></div></footer>
}

export function Layout({ children }) { return <><Navbar /><main><PublicContent>{children}</PublicContent></main><LearnDiscover /><WhatsAppButton /><Footer /></> }

export function SectionHeading({ eyebrow, title, description, action }) { return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div> }

export function Price({ amount = 2999 }) { return <span className="price">{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount)}</span> }
export function DemoLink({ project, className = 'demo-link', children }) { if (project.available === false) return <span className={className}>Currently Unavailable</span>; return project.demoUrl ? <a className={className} href={project.demoUrl} target="_blank" rel="noopener noreferrer">{children || <><Play size={12} /> Demo</>}</a> : <Link className={className} to={`/projects/${project.slug}#demo`}>{children || <><Play size={12} /> Demo</>}</Link> }

export function ProjectCard({ project, compact = false, onCompare, compared = false }) {
  const badges = [project.available === false && 'Currently Unavailable', project.featured && 'Featured', project.trending && 'Trending', project.popular && 'Popular', project.level === 'Beginner' && 'Beginner friendly', project.newProject && 'New'].filter(Boolean).slice(0, 2)
  return <article className={compact ? 'project-card project-card-compact' : 'project-card'}><Link to={`/projects/${project.slug}`} className="project-image"><img src={project.image} alt={project.title} loading="lazy" />{badges.length > 0 && <span className="card-badge">{badges[0]}</span>}<span className="image-arrow"><ArrowUpRight size={16} /></span></Link><div className="project-card-body"><div className="card-meta"><span>{project.domain}</span><span>{project.level}</span></div><Link to={`/projects/${project.slug}`}><h3>{project.title}</h3></Link><p>{project.description}</p>{!compact && <div className="tech-row">{(project.technologies || []).map((technology) => <span key={technology}>{technology}</span>)}<span>{project.projectType}</span></div>}<div className="project-card-footer"><Price amount={project.price} /><span className="project-actions"><Link className="text-link" to={`/projects/${project.slug}`}>View project <ChevronRight size={15} /></Link><DemoLink project={project} /></span></div>{onCompare && <button className={compared ? 'compare-check active' : 'compare-check'} onClick={() => onCompare(project)}><Check size={14} /> {compared ? 'Added to compare' : 'Compare'}</button>}</div></article>
}

export function StudentJourney() {
  const steps = [['01', 'Choose Your Domain', 'Start with what makes you curious.', Compass], ['02', 'Find Your Project', 'Match the brief to your skills.', Search], ['03', 'Get Your Complete Kit', 'Everything is ready to begin.', Award], ['04', 'Build With Guidance', 'Learn by making real progress.', Hammer], ['05', 'Prepare for Your Viva', 'Present your work with confidence.', Target]]
  return <section className="section journey-upgrade"><div className="container"><SectionHeading eyebrow="A clearer path forward" title="Your Project Journey, Simplified." description="From choosing an idea to confidently presenting your project, Innovix supports you at every step." /><div className="journey-timeline">{steps.map(([number, title, copy, Icon], index) => <div className="journey-upgrade-step" key={title}><div className="journey-step-marker"><span>{number}</span><Icon size={19} /></div><div><b>{title}</b><p>{copy}</p></div>{index < steps.length - 1 && <span className="journey-connector" />}</div>)}</div></div></section>
}

export function ValueSection() {
  const features = [['Complete Source Code', Code2], ['Project Documentation', FileText], ['PPT Support', BookOpen], ['Installation Guidance', Wrench], ['Output / Demo Video', Play], ['Project Explanation', Sparkles], ['Viva Preparation', Target], ['Technical Support', ShieldCheck]]
  return <section className="value-section"><div className="container value-inner"><div className="value-heading"><span className="eyebrow">Project support</span><h2>Practical work.<br /><em>Clear guidance.</em></h2><p>Explore the project listings for their saved prices and choose the package support that fits your needs.</p></div><div className="value-price"><span>₹2,999</span><small>starting from</small><b>See each project listing for its saved price.</b></div><div className="value-features">{features.map(([label, Icon]) => <div key={label}><Icon size={17} /><span>{label}</span></div>)}</div></div></section>
}

export function DemoSection({ projects }) {
  return <section className="section demo-section"><div className="container"><SectionHeading eyebrow="A little closer to the work" title="See It Before You Choose It." description="Explore project demos and understand how your project works before making your choice." /><div className="demo-grid">{projects.slice(0, 3).map((project) => <article className="demo-card" key={project._id || project.slug}><div className="demo-visual"><img src={project.image} alt="" loading="lazy" /><span><Play size={14} fill="currentColor" /> Demo preview</span></div><div className="demo-body"><div className="card-meta"><span>{project.technologies?.[0]}</span><span>{project.level}</span></div><h3>{project.title}</h3><p>{project.description}</p><div><DemoLink project={project} className="button button-dark">Watch demo <Play size={14} /></DemoLink><Link className="text-link" to={`/projects/${project.slug}`}>View project <ArrowRight size={15} /></Link></div></div></article>)}</div></div></section>
}

export function FAQ() {
  const questions = ['What is included with the ₹2,999 project?', 'Do I receive complete source code?', 'Do you provide project documentation and PPT support?', 'Will you explain the project and prepare me for viva?', 'Can I customize a project?', 'Do you provide internships?']
  const [active, setActive] = useState(0)
  return <div className="faq-list">{questions.map((question, index) => <div className={active === index ? 'faq-item active' : 'faq-item'} key={question}><button onClick={() => setActive(active === index ? -1 : index)}>{question}<ChevronDown size={18} /></button>{active === index && <p>Yes. Innovix keeps the experience practical and transparent. You receive the core project resources, documentation support, guidance, and a clear next step for your academic requirement.</p>}</div>)}</div>
}

export function FormField({ label, as = 'input', ...props }) { const Tag = as; const academicField = label === 'Department' || label === 'Student Department' || label === 'Academic Program'; const displayLabel = academicField ? 'Degree / Course / Department' : label; const fieldProps = academicField ? { placeholder: 'Type your degree or course', ...props } : props; return <label className="form-field"><span>{displayLabel}</span><Tag {...fieldProps} /></label> }

export function CourseAutocomplete({ value, onChange }) {
  const suggestions = ['MCA', 'BCA', 'BBA', 'B.Com', 'B.Sc', 'B.Tech', 'B.Sc Computer Science', 'B.Com Computer Applications', 'B.Tech Computer Science and Engineering', 'Computer Applications', 'MBA', 'M.Tech', 'Diploma', 'B.Sc Agriculture', 'Mechanical Engineering', 'Biotechnology', 'Visual Communication']
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const matches = suggestions.filter((item) => !value.trim() || item.toLowerCase().includes(value.trim().toLowerCase())).slice(0, 6)
  const choose = (item) => { onChange(item); setOpen(false); setActive(-1) }
  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown' && matches.length) { event.preventDefault(); setOpen(true); setActive((index) => (index + 1) % matches.length) }
    if (event.key === 'ArrowUp' && matches.length) { event.preventDefault(); setActive((index) => (index - 1 + matches.length) % matches.length) }
    if (event.key === 'Enter' && active >= 0 && matches[active]) { event.preventDefault(); choose(matches[active]) }
    if (event.key === 'Escape') setOpen(false)
  }
  return <div className="course-autocomplete"><input value={value} onChange={(event) => { onChange(event.target.value); setOpen(true); setActive(-1) }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)} onKeyDown={handleKeyDown} placeholder="Example: MCA, BCA, B.Tech CSE, B.Com CA, MBA, B.Sc Agriculture..." aria-label="Degree or course" role="combobox" aria-autocomplete="list" aria-expanded={open && matches.length > 0} aria-controls="course-suggestions" autoComplete="off" />{open && matches.length > 0 && <div className="course-suggestions" id="course-suggestions" role="listbox">{matches.map((item, index) => <button type="button" role="option" aria-selected={index === active} className={index === active ? 'active' : ''} key={item} onMouseDown={() => choose(item)}>{item}</button>)}</div>}</div>
}

export function Toast({ children }) { return <div className="toast"><Check size={17} /> {children}</div> }
