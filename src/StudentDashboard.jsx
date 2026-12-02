
import { StudentLearningProgress } from './StudentLearning'
import { sameInternshipDomain } from '../shared/internship-domain'
import { internshipDisplayName } from './approved-internships.js'
import { useSite } from './site-context'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, BookOpen, Video, LockKeyhole } from 'lucide-react'
import { studentFetch } from './student-api'
import { useStudentSession } from './student-session-context'
import { RecordedClasses } from './ContentCreation'
import { TodayTechUpdate } from './TechNews'

const paymentUrl = (domain, next = 'dashboard') =>
  `/internships/${encodeURIComponent(domain)}?next=${encodeURIComponent(next)}#internship-payment`

function hasVerifiedTestPayment(data) {
  return (
    data?.paymentVerified === true &&
    data?.hasDomainAccess === true
  )
}

export function StudentDashboard({ internshipOnly = false }) {
  const { settings, domains } = useSite()
  const { student } = useStudentSession()

  const track = domains.find(item =>
    sameInternshipDomain(item.name, student.internshipDomain)
  )

  const [state, setState] = useState({
    data: null,
    error: ''
  })

  const [attempt, setAttempt] = useState(0)

  const requestKey = `${student.studentId || student._id}:${student.internshipDomain}:${attempt}`

  useEffect(() => {
    let active = true

    studentFetch(`/student/dashboard?domain=${encodeURIComponent(student.internshipDomain)}`)
      .then(data => {
        if (active) setState({ data, error: '', key: requestKey })
      })
      .catch(error => {
        if (active) {
          setState({
            data: null,
            error: error.message,
            key: requestKey
          })
        }
      })

    return () => {
      active = false
    }
  }, [requestKey, student.internshipDomain])

  useEffect(() => {
    const refresh = () => {
      setAttempt(value => value + 1)
    }

    window.addEventListener(
      'innovix-learning-change',
      refresh
    )

    return () => {
      window.removeEventListener(
        'innovix-learning-change',
        refresh
      )
    }
  }, [])

  const currentState = state.key === requestKey ? state : { data: null, error: '' }
  const data = currentState.data && sameInternshipDomain(currentState.data.student?.internshipDomain, student.internshipDomain) ? currentState.data : null
  const paid = hasVerifiedTestPayment(data)

  const recordedAvailable =
    paid && Boolean(data?.recordedClassesAvailable)

  return (
    <section className="section container student-dashboard">
      <div className="student-welcome-banner">
        <span className="eyebrow">
          {internshipOnly
            ? 'My Internship'
            : 'Student Dashboard'}
        </span>

        <h1>
          {internshipOnly
            ? internshipDisplayName(student.internshipDomain)
            : `Welcome, ${student.fullName}`}
        </h1>

        <p>
          Your learning journey with Innovix Projects.
        </p>

        <div
          className="student-welcome-orbit"
          aria-hidden="true"
        >
          <span>LEARN</span>
          <b>i</b>
          <span>BUILD / GROW</span>
        </div>
      </div>

      <nav
        className="student-dashboard-nav"
        aria-label="Student navigation"
      >
        <Link to="/student">Dashboard</Link>

        <Link to="/student/internship">
          My Internship
        </Link>

        {settings.tasksEnabled && (
          <>
            <Link to="/student/tasks">
              My Tasks
            </Link>

            <Link to="/student/tasks?stage=Project">
              Final Projects
            </Link>
          </>
        )}

        {settings.certificateVerificationEnabled && (
          <Link to="/student/certificates">
            My Certificates
          </Link>
        )}

        {settings.newsEnabled &&
          settings.techNewsEnabled && (
            <Link to="/tech-news">
              Daily Tech News
            </Link>
          )}
      </nav>

      <label>Selected internship <select aria-label="Selected internship" value={student.internshipDomain} onChange={event => { window.location.assign(`/student/internship?domain=${encodeURIComponent(event.target.value)}`) }}>{domains.filter(item => item.active && item.name !== 'AI Tools').map(item => <option key={item.name} value={item.name}>{internshipDisplayName(item.name)}</option>)}</select></label>

      <dl className="student-info-grid">
        <div>
          <dt>Student ID</dt>
          <dd>{student.studentId}</dd>
        </div>

        <div>
          <dt>Internship Domain</dt>
          <dd>{internshipDisplayName(student.internshipDomain)}</dd>
        </div>

        <div>
          <dt>College / Institution</dt>
          <dd>
            {student.college}
          </dd>
        </div>

        <div>
          <dt>Course / Year</dt>
          <dd>
            {student.course} · {student.yearOfStudy}
          </dd>
        </div>
      </dl>

      {currentState.error && (
        <div role="alert">
          <p>{currentState.error}</p>

          <button
            type="button"
            className="button button-outline"
            onClick={() => {
              setState({ data: null, error: '' })
              setAttempt(value => value + 1)
            }}
          >
            Retry
          </button>
        </div>
      )}

      {!data && !currentState.error && (
        <p role="status">
          Loading your learning space...
        </p>
      )}

      {data && (
        <>
          <div className="student-status">
            <b>
              Internship Status: {data.internshipStatus}
            </b>

            <p>{data.internshipStatusNote}</p>

            <p>
              Learning payment:{' '}
              <strong>
                {data.paymentVerified
                  ? data.accessLabel || 'Payment Verified'
                  : 'Payment Pending'}
              </strong>
            </p>

            {!data.paymentVerified && (
              <Link
                className="button button-dark"
                to={paymentUrl(
                  student.internshipDomain,
                  'dashboard'
                )}
              >
                <LockKeyhole size={16} />
                Make Payment
              </Link>
            )}

            <a
              className="text-link"
              href="/internships#internship-application"
            >
              View internship application
              <ArrowRight size={14} />
            </a>
          </div>

          <div className="student-resource-grid">
            <StudentLiveClass
              domain={student.internshipDomain}
              liveClass={data.liveClass}
              liveClassUrl={
                paid ? data.liveClassUrl : null
              }
              fallbackTitle={track?.classTitle}
              paymentVerified={data.paymentVerified}
              domainAccess={data.hasDomainAccess}
              liveClassAvailable={Boolean(track?.active && track?.liveClassEnabled && track?.classActive)}
            />

            <article>
              <BookOpen size={23} />

              <h2>Recorded Classes</h2>

              <p>
                Review lessons at your own pace.
              </p>

              {recordedAvailable ? (
                <Link
                  className="button button-outline"
                  to={`/student/recorded-classes?domain=${encodeURIComponent(student.internshipDomain)}`}
                >
                  View Recorded Classes
                </Link>
              ) : !data.paymentVerified ? (
                <Link
                  className="button button-outline"
                  to={paymentUrl(
                    student.internshipDomain,
                    'recorded'
                  )}
                >
                  <LockKeyhole size={16} />
                  Unlock Recorded Classes
                </Link>
              ) : (
                <p>
                  Recorded classes are currently
                  unavailable for your domain.
                </p>
              )}
            </article>

            {settings.newsEnabled &&
              settings.techNewsEnabled && (
                <article>
                  <BookOpen size={23} />

                  <h2>Daily Tech News</h2>

                  <p>
                    Explore technology updates and
                    career insights curated for interns.
                  </p>

                  <Link
                    className="button button-outline"
                    to="/tech-news"
                  >
                    Read Daily Tech News
                  </Link>
                </article>
              )}

            <article>
              <BookOpen size={23} />

              <h2>Learning Progress</h2>

              <p>
                Track your batch, assignments,
                completed learning and certificate
                requirements below.
              </p>

              <a
                className="text-link"
                href="#learning-progress"
              >
                View Progress
              </a>
            </article>
          </div>

          {paid && <StudentLearningProgress />}
          {!internshipOnly && <StudentProgramsPanel />}
          <TodayTechUpdate />
        </>
      )}
    </section>
  )
}

function StudentProgramsPanel() {
  const [programsState, setProgramsState] = useState({ loading: true, data: null, error: '' })

  useEffect(() => {
    let active = true
    studentFetch('/student/programs/enrollments')
      .then(data => {
        if (active) setProgramsState({ loading: false, data, error: '' })
      })
      .catch(err => {
        if (active) setProgramsState({ loading: false, data: null, error: err.message || '' })
      })
    return () => { active = false }
  }, [])

  const enrollments = programsState.data?.programEnrollments || []
  const applications = programsState.data?.applications || []
  if (programsState.loading || programsState.error || (!enrollments.length && !applications.length)) {
    return null
  }

  return (
    <section className="student-programs-panel" aria-label="My Enrolled Programs" style={{ marginTop: 32 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <span className="eyebrow">All Programs &amp; Courses</span>
          <h2 style={{ margin: '4px 0 0' }}>My Enrolled Programs</h2>
        </div>
        <Link className="button button-outline" to="/programs/enroll">
          Explore More Programs <ArrowRight size={15} />
        </Link>
      </div>

      {enrollments.length > 0 && (
        <div className="student-resource-grid">
          {enrollments.map(item => (
            <article key={item._id}>
              <span className="eyebrow">{item.learningMode} {item.programType}</span>
              <h3>{internshipDisplayName(item.domain)}</h3>
              <p>
                <strong>Enrollment:</strong> {item.status} · <strong>Payment:</strong> {item.paymentStatus}
              </p>
              {item.batch && (
                <p>
                  <strong>Batch:</strong> {item.batch.name} ({item.batch.code})
                </p>
              )}
              {(item.duration || item.classSchedule) && (
                <p>
                  {item.duration && <><strong>Duration:</strong> {item.duration} </>}
                  {item.classSchedule && <>· <strong>Schedule:</strong> {item.classSchedule}</>}
                </p>
              )}
              {item.trainerName && <p><strong>Trainer:</strong> {item.trainerName}</p>}
              {item.learningMode === 'Offline' && item.offlineLocation && (
                <p><strong>Classroom Location:</strong> {item.offlineLocation}</p>
              )}
              {item.learningMode === 'Offline' && item.attendanceSummary?.totalSessions > 0 && (
                <p>
                  <strong>Attendance:</strong> {item.attendanceSummary.attendedSessions} / {item.attendanceSummary.totalSessions} sessions
                </p>
              )}
              <p>
                <strong>Certificate:</strong> {item.certificateStatus || 'Pending'}
                {item.placementStatus && item.placementStatus !== 'Not Applicable' && (
                  <> · <strong>Placement Support:</strong> {item.placementStatus}</>
                )}
              </p>
              {item.learningAccessStatus === 'UNLOCKED' ? (
                <div>
                  {item.learningMode === 'Online' && item.onlineClassLink && (
                    <a className="button button-dark" href={item.onlineClassLink} target="_blank" rel="noopener noreferrer">
                      Join Program Session
                    </a>
                  )}
                  {(item.learningMaterials || []).length > 0 && (
                    <ul style={{ marginTop: 10, paddingLeft: 18 }}>
                      {item.learningMaterials.map((mat, idx) => (
                        <li key={idx}>
                          {mat.url ? (
                            <a href={mat.url} target="_blank" rel="noopener noreferrer">{mat.title} ({mat.type})</a>
                          ) : (
                            <span>{mat.title} ({mat.type})</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <p><strong>Learning Access:</strong> Locked until payment or Admin approval is confirmed.</p>
              )}
            </article>
          ))}
        </div>
      )}

      {applications.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <h3>Recent Program Enquiries &amp; Applications</h3>
          <ul>
            {applications.map(app => (
              <li key={app._id}>
                {app.learningMode} {app.programType} — {internshipDisplayName(app.domain)} · Status: <strong>{app.status}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}


export function StudentLiveClass({
  domain,
  liveClass,
  liveClassUrl,
  fallbackTitle = 'Live Class',
  paymentVerified = false,
  domainAccess = paymentVerified,
  liveClassAvailable = true
}) {
  return (
    <article>
      <Video size={23} />

      <h2>
        {liveClass?.title ||
          fallbackTitle ||
          'Live Class'}
      </h2>

      {liveClass?.date && (
        <p>
          {liveClass.date} {liveClass.startTime}
        </p>
      )}

      {liveClass?.description && (
        <p>{liveClass.description}</p>
      )}

      <p>
        Join your {internshipDisplayName(domain)} learning session.
      </p>

      {!paymentVerified ? (
        <>
          <p>Payment Pending</p>

          <Link
            className="button button-dark"
            to={paymentUrl(domain, 'live')}
          >
            <LockKeyhole size={16} />
            Join Live Class — Make Payment
          </Link>
        </>
      ) : !domainAccess ? (
        <p>Payment is verified, but internship access is unavailable. Contact Admin to review your batch and domain.</p>
      ) : liveClassUrl ? (
        <a
          className="button button-dark"
          href={liveClassUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Join Live Class
        </a>
      ) : !liveClassAvailable ? (
        <p>Live classes are currently unavailable for your domain.</p>
      ) : (
        <>
          <button
            type="button"
            className="button button-dark"
            disabled
          >
            Join Live Class
          </button>

          <p>
            Payment verified. Live class link
            will be updated soon.
          </p>
        </>
      )}
    </article>
  )
}

export function StudentRecordedClasses() {
  const { domains } = useSite()
  const { student } = useStudentSession()
  const navigate = useNavigate()

  const track = domains.find(item =>
    sameInternshipDomain(
      item.name,
      student.internshipDomain
    )
  )

  const [state, setState] = useState({
    data: null,
    error: ''
  })

  const [attempt, setAttempt] = useState(0)

  const requestKey = `${student.studentId || student._id}:${student.internshipDomain}:${attempt}`

  useEffect(() => {
    let active = true

    studentFetch(`/student/dashboard?domain=${encodeURIComponent(student.internshipDomain)}`)
      .then(data => {
        if (active) {
          setState({ data, error: '', key: requestKey })
        }
      })
      .catch(error => {
        if (active) {
          setState({
            data: null,
            error: error.message,
            key: requestKey
          })
        }
      })

    return () => {
      active = false
    }
  }, [requestKey, student.internshipDomain])

  useEffect(() => {
    const refresh = () => {
      setAttempt(value => value + 1)
    }

    window.addEventListener(
      'innovix-learning-change',
      refresh
    )

    return () => {
      window.removeEventListener(
        'innovix-learning-change',
        refresh
      )
    }
  }, [])

  const currentState = state.key === requestKey ? state : { data: null, error: '' }
  const data = currentState.data && sameInternshipDomain(currentState.data.student?.internshipDomain, student.internshipDomain) ? currentState.data : null
  const paid = hasVerifiedTestPayment(data)

  if (currentState.error) {
    return (
      <section className="section container">
        <p role="alert">{currentState.error}</p>
      </section>
    )
  }

  if (!data) {
    return (
      <section className="section container">
        Loading recorded classes...
      </section>
    )
  }

  return (
    <section className="section container student-dashboard">
      <span className="eyebrow">
        {student.internshipDomain}
      </span>

      <h1>Recorded Classes</h1>

      <Link className="back-link" to="/student">
        ← Back to Dashboard
      </Link>

      {!paid && data.paymentVerified ? <p>{data.internshipStatusNote}</p> : !paid ? (
        <>
          <p>
            Payment Pending. Complete your internship
            verified payment to access recorded classes.
          </p>

          <Link
            className="button button-dark"
            to={paymentUrl(
              student.internshipDomain,
              'recorded'
            )}
          >
            Make Payment
          </Link>
        </>
      ) : track?.recordedClassesEnabled &&
        data.recordedClassesAvailable ? (
        <RecordedClasses
          domain={student.internshipDomain}
          onClose={() => navigate('/student')}
        />
      ) : (
        <p>
          Recorded classes are currently unavailable
          for your domain.
        </p>
      )}
    </section>
  )
}
