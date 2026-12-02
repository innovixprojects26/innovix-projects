import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  PLACEMENT_PAYMENT_TIMINGS,
  PLACEMENT_POLICIES,
  PROGRAM_APPLICATION_STATUSES,
  PROGRAM_BATCH_STATUSES,
  PROGRAM_CATEGORY_KEYS,
  PROGRAM_ENROLLMENT_STATUSES,
  formatInr,
} from '../shared/programs.js'
import { studentDomains } from '../shared/student.js'
import { API_BASE, adminFetch, getAdminToken } from './api'
import { internshipDisplayName } from './approved-internships.js'

const categoryLabels = {
  online_course: 'Online Courses',
  offline_course: 'Offline Courses',
  online_internship: 'Online Internships',
  offline_internship: 'Offline Internships',
}

const dateText = value => (value ? new Date(value).toLocaleDateString('en-IN') : '—')
const isoDateInput = value => (value ? new Date(value).toISOString().slice(0, 10) : '')

async function downloadCsv(type, category) {
  const query = new URLSearchParams({ type, ...(category ? { category } : {}) })
  const response = await fetch(`${API_BASE}/admin/programs/export?${query}`, {
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  })
  if (!response.ok) throw new Error('CSV export failed.')
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `program-${type}-${category || 'all'}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function ProgramsAdmin() {
  const [activeTab, setActiveTab] = useState('online_course')
  const [state, setState] = useState({ loading: true, data: null, error: '' })
  const [version, setVersion] = useState(0)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  const [batchForm, setBatchForm] = useState(null)
  const [specialModal, setSpecialModal] = useState(null)
  const [materialEdit, setMaterialEdit] = useState(null)

  const reload = () => setVersion(v => v + 1)

  useEffect(() => {
    let active = true
    adminFetch('/programs')
      .then(data => { if (active) setState({ loading: false, data, error: '' }) })
      .catch(err => { if (active) setState(prev => ({ ...prev, loading: false, error: err.message || 'Unable to load programs.' })) })
    return () => { active = false }
  }, [version])

  const act = async (fn, successMsg) => {
    setBusy(true)
    setActionError('')
    setNotice('')
    try {
      await fn()
      setNotice(successMsg)
      window.dispatchEvent(new Event('innovix-content-change'))
      await reload()
      return true
    } catch (err) {
      setActionError(err.message || 'Operation failed.')
      return false
    } finally {
      setBusy(false)
    }
  }

  const programs = state.data?.programs || []
  const currentProgram = programs.find(p => p.category === activeTab)
  const batches = (state.data?.batches || []).filter(b => b.programCategory === activeTab)
  const applications = (state.data?.applications || []).filter(a => a.category === activeTab)
  const enrollments = (state.data?.enrollments || []).filter(e => e.category === activeTab)

  return (
    <section className="admin-page">
      <span className="eyebrow">Central management</span>
      <h1>Programs Management</h1>
      <p>
        Manage Online Courses, Offline Courses, Online Internships, and Offline Internships separately —
        including pricing, placement support policies, domains, batches, admissions, and Special Access.
      </p>

      <div className="admin-toolbar" style={{ flexWrap: 'wrap', gap: 8 }}>
        {PROGRAM_CATEGORY_KEYS.map(key => (
          <button
            key={key}
            type="button"
            className={`admin-button ${activeTab === key ? 'dark' : 'light'}`}
            onClick={() => {
              setActiveTab(key)
              setBatchForm(null)
              setSpecialModal(null)
              setMaterialEdit(null)
              setActionError('')
              setNotice('')
            }}
          >
            {categoryLabels[key]}
          </button>
        ))}
      </div>

      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {actionError && <p className="admin-error" role="alert">{actionError}</p>}
      {state.error && (
        <p className="admin-error" role="alert">
          {state.error}{' '}
          <button type="button" className="admin-button light" onClick={reload}>Retry</button>
        </p>
      )}
      {state.loading && !state.data && <p role="status">Loading programs configuration...</p>}

      {currentProgram && (
        <>
          {activeTab === 'online_internship' ? (
            <OnlineInternshipReadOnlyPanel
              key={currentProgram.category}
              program={currentProgram}
              busy={busy}
              onSaveMeta={payload => act(
                () => adminFetch(`/programs/${activeTab}`, { method: 'PUT', body: JSON.stringify(payload) }),
                'Online Internship informational highlights saved.'
              )}
            />
          ) : (
            <ProgramEditor
              key={`${currentProgram.category}-${currentProgram.updatedAt || 'init'}`}
              program={currentProgram}
              busy={busy}
              onSave={payload => act(
                () => adminFetch(`/programs/${activeTab}`, { method: 'PUT', body: JSON.stringify(payload) }),
                `${categoryLabels[activeTab]} configuration saved.`
              )}
            />
          )}

          {/* ── Batch Management ──────────────────────────────────────────── */}
          <section className="admin-record">
            <div className="admin-toolbar">
              <h2>Batches — {categoryLabels[activeTab]} ({batches.length})</h2>
              <button
                type="button"
                className="admin-button dark"
                onClick={() => setBatchForm({
                  programCategory: activeTab,
                  domain: studentDomains[0],
                  name: '',
                  code: '',
                  startDate: '',
                  endDate: '',
                  classTiming: '',
                  duration: currentProgram.duration || '',
                  trainer: '',
                  maxSeats: 30,
                  admissionOpenDate: '',
                  admissionCloseDate: '',
                  onlineClassLink: '',
                  offlineLocation: '',
                  status: 'Upcoming',
                  active: true,
                })}
              >
                New {categoryLabels[activeTab]} Batch
              </button>
            </div>

            {batchForm && (
              <BatchEditor
                key={batchForm._id || 'new-batch'}
                initial={batchForm}
                busy={busy}
                onCancel={() => setBatchForm(null)}
                onSave={async payload => {
                  const ok = await act(
                    () => adminFetch(
                      batchForm._id ? `/programs/batches/${batchForm._id}` : '/programs/batches',
                      { method: batchForm._id ? 'PATCH' : 'POST', body: JSON.stringify(payload) }
                    ),
                    batchForm._id ? 'Batch updated.' : 'Batch created.'
                  )
                  if (ok) setBatchForm(null)
                }}
              />
            )}

            {batches.length ? (
              <div className="management-table">
                <table>
                  <thead>
                    <tr>
                      <th>Batch / Code</th>
                      <th>Domain</th>
                      <th>Dates &amp; Timing</th>
                      <th>Trainer / Mode Info</th>
                      <th>Seats</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map(batch => (
                      <tr key={batch._id}>
                        <td><strong>{batch.name}</strong><br /><code>{batch.code}</code></td>
                        <td>{internshipDisplayName(batch.domain)}</td>
                        <td>{dateText(batch.startDate)} – {dateText(batch.endDate)}<br />{batch.classTiming || '—'}</td>
                        <td>
                          {batch.trainer}
                          {batch.offlineLocation && <><br /><small>{batch.offlineLocation}</small></>}
                        </td>
                        <td>{batch.enrollmentCount ?? 0} / {batch.maxSeats}</td>
                        <td>{batch.status} · {batch.active ? 'Active' : 'Inactive'}</td>
                        <td>
                          <div className="admin-card-actions">
                            {batch.status !== 'Completed' && (
                              <button type="button" onClick={() => setBatchForm(batch)}>Edit</button>
                            )}
                            {batch.status === 'Draft' && (batch.enrollmentCount ?? 0) === 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Delete unused draft batch ${batch.code}?`)) {
                                    act(() => adminFetch(`/programs/batches/${batch._id}`, { method: 'DELETE' }), 'Draft batch deleted.')
                                  }
                                }}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="admin-empty">No batches configured for {categoryLabels[activeTab]} yet.</p>
            )}
          </section>

          {/* ── Applications & Enquiries (Course & Offline Internship) ────── */}
          {activeTab !== 'online_internship' && (
            <section className="admin-record">
              <div className="admin-toolbar">
                <h2>Applications &amp; Enquiries ({applications.length})</h2>
                <button
                  type="button"
                  className="admin-button light"
                  onClick={() => downloadCsv('applications', activeTab).catch(err => setActionError(err.message))}
                >
                  Export Applications CSV
                </button>
              </div>
              {applications.length ? (
                <div className="management-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Applicant</th>
                        <th>Domain / Batch</th>
                        <th>Quote Summary</th>
                        <th>Message</th>
                        <th>Status</th>
                        <th>Decision</th>
                      </tr>
                    </thead>
                    <tbody>
                      {applications.map(app => (
                        <tr key={app._id}>
                          <td>
                            <strong>{app.studentName}</strong><br />
                            {app.email}<br />
                            <small>{app.phoneInternational || app.phone}</small>
                          </td>
                          <td>
                            {internshipDisplayName(app.domain)}<br />
                            <small>{app.batch ? `${app.batch.name} (${app.batch.code})` : 'No batch assigned'}</small>
                          </td>
                          <td>
                            {app.quotedSummary?.pricingConfigured
                              ? formatInr(app.quotedSummary.payableTotal ?? app.quotedSummary.baseFee)
                              : 'Contact Us for Pricing'}
                            {app.quotedSummary?.placementRangeLabel && (
                              <><br /><small>Placement: {app.quotedSummary.placementRangeLabel}</small></>
                            )}
                          </td>
                          <td>{app.message || '—'}</td>
                          <td>{app.status}</td>
                          <td>
                            <select
                              aria-label={`Application status for ${app.studentName}`}
                              value={app.status}
                              disabled={busy}
                              onChange={e => act(
                                () => adminFetch(`/programs/applications/${app._id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ status: e.target.value }),
                                }),
                                `Application updated to ${e.target.value}.`
                              )}
                            >
                              {PROGRAM_APPLICATION_STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">No applications or enquiries yet for {categoryLabels[activeTab]}.</p>
              )}
            </section>
          )}

          {/* ── Enrollments & Special Access ──────────────────────────────── */}
          {activeTab !== 'online_internship' && (
            <section className="admin-record">
              <div className="admin-toolbar">
                <h2>Enrollments &amp; Special Access ({enrollments.length})</h2>
                <button
                  type="button"
                  className="admin-button light"
                  onClick={() => downloadCsv('enrollments', activeTab).catch(err => setActionError(err.message))}
                >
                  Export Enrollments CSV
                </button>
              </div>
              {enrollments.length ? (
                <div className="management-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Domain / Batch</th>
                        <th>Payment &amp; Access</th>
                        <th>Placement</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {enrollments.map(item => (
                        <tr key={item._id}>
                          <td>
                            <strong>{item.student?.fullName || 'Student'}</strong><br />
                            <small>{item.student?.studentId} · {item.student?.email}</small>
                          </td>
                          <td>
                            {internshipDisplayName(item.domain)}<br />
                            <small>{item.batch ? `${item.batch.name} (${item.batch.code})` : 'Unassigned'}</small>
                          </td>
                          <td>
                            <strong>{item.paymentStatus}</strong> · {item.learningAccessStatus}<br />
                            <small>Status: {item.status}</small>
                          </td>
                          <td>{item.placementStatus}</td>
                          <td>
                            <div className="admin-card-actions">
                              <button type="button" onClick={() => setSpecialModal(item)}>Special Access</button>
                              <button type="button" onClick={() => setMaterialEdit(item)}>Details / Materials</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">No student enrollments recorded yet for {categoryLabels[activeTab]}.</p>
              )}

              {specialModal && (
                <ProgramSpecialAccessPanel
                  key={specialModal._id}
                  enrollment={specialModal}
                  busy={busy}
                  onClose={() => setSpecialModal(null)}
                  onSubmit={payload => act(
                    () => adminFetch(`/programs/enrollments/${specialModal._id}/special-access`, {
                      method: 'POST',
                      body: JSON.stringify(payload),
                    }),
                    'Special access updated.'
                  )}
                />
              )}

              {materialEdit && (
                <EnrollmentDetailsEditor
                  key={materialEdit._id}
                  enrollment={materialEdit}
                  batches={batches.filter(b => b.domain === materialEdit.domain)}
                  busy={busy}
                  onClose={() => setMaterialEdit(null)}
                  onSave={async payload => {
                    const ok = await act(
                      () => adminFetch(`/programs/enrollments/${materialEdit._id}`, {
                        method: 'PATCH',
                        body: JSON.stringify(payload),
                      }),
                      'Enrollment details updated.'
                    )
                    if (ok) setMaterialEdit(null)
                  }}
                />
              )}
            </section>
          )}
        </>
      )}
    </section>
  )
}

function OnlineInternshipReadOnlyPanel({ program, busy, onSaveMeta }) {
  const [headline, setHeadline] = useState(program.headline || '')
  const [description, setDescription] = useState(program.description || '')
  const [benefits, setBenefits] = useState(program.benefits || [])

  return (
    <section className="admin-record">
      <h2>Online Internships — Authoritative Configuration</h2>
      <p>
        Online Internship pricing (currently ₹499 across domains), live/recorded flags, and student batches
        are managed authoritatively in{' '}
        <Link className="text-link" to="/admin/internship-domains">Internship Domains</Link> and{' '}
        <Link className="text-link" to="/admin/batches">Internship Batches</Link>.
        No duplicate pricing fields are exposed here to prevent conflicts.
      </p>
      <div className="management-table">
        <table>
          <thead>
            <tr>
              <th>Domain</th>
              <th>Active</th>
              <th>Applications</th>
              <th>Current DB Price</th>
            </tr>
          </thead>
          <tbody>
            {(program.domainConfigs || []).map(dc => (
              <tr key={dc.domain}>
                <td>{internshipDisplayName(dc.domain)}</td>
                <td>{dc.active ? 'Active' : 'Inactive'}</td>
                <td>{dc.admissionsOpen ? 'Open' : 'Closed'}</td>
                <td><strong>{formatInr(dc.price)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form
        className="admin-editor"
        style={{ marginTop: 16 }}
        onSubmit={e => {
          e.preventDefault()
          onSaveMeta({ headline, description, benefits })
        }}
      >
        <h3>Display Highlights &amp; Benefit Cards</h3>
        <div className="admin-form-grid">
          <label className="admin-span">
            Headline
            <input value={headline} maxLength={300} onChange={e => setHeadline(e.target.value)} />
          </label>
          <label className="admin-span">
            Description
            <textarea rows={2} value={description} maxLength={3000} onChange={e => setDescription(e.target.value)} />
          </label>
        </div>
        <div className="admin-checks">
          {benefits.map((b, idx) => (
            <label key={b.key || idx}>
              <input
                type="checkbox"
                checked={Boolean(b.enabled)}
                onChange={e => setBenefits(benefits.map((row, i) => (i === idx ? { ...row, enabled: e.target.checked } : row)))}
              />
              {b.title}
            </label>
          ))}
        </div>
        <button className="admin-button dark" disabled={busy}>Save Highlights</button>
      </form>
    </section>
  )
}

function ProgramEditor({ program, busy, onSave }) {
  const [form, setForm] = useState({
    name: program.name || '',
    headline: program.headline || '',
    description: program.description || '',
    imageUrl: program.imageUrl || '',
    duration: program.duration || '',
    eligibility: program.eligibility || '',
    certificationInfo: program.certificationInfo || '',
    syllabusText: (program.syllabus || []).join('\n'),
    outcomesText: (program.learningOutcomes || []).join('\n'),
    benefits: program.benefits || [],
    baseFee: program.baseFee ?? '',
    modeFee: program.modeFee ?? 0,
    discountAmount: program.discountAmount ?? 0,
    taxPercent: program.taxPercent ?? 0,
    placement: {
      enabled: Boolean(program.placement?.enabled),
      fee: program.placement?.fee ?? '',
      minFee: program.placement?.minFee ?? 0,
      maxFee: program.placement?.maxFee ?? 0,
      policy: program.placement?.policy || 'not_applicable',
      paymentTiming: program.placement?.paymentTiming || 'not_applicable',
      eligibility: program.placement?.eligibility || '',
      resumePrep: Boolean(program.placement?.resumePrep),
      mockInterviews: Boolean(program.placement?.mockInterviews),
      interviewPrep: Boolean(program.placement?.interviewPrep),
      jobGuidance: Boolean(program.placement?.jobGuidance),
      note: program.placement?.note || '',
    },
    domainConfigs: program.domainConfigs || [],
    published: Boolean(program.published),
    admissionsOpen: Boolean(program.admissionsOpen),
    onlineEnrollmentEnabled: Boolean(program.onlineEnrollmentEnabled),
    offlineEnrollmentEnabled: Boolean(program.offlineEnrollmentEnabled),
    paymentsEnabled: Boolean(program.paymentsEnabled),
    enquiryOnly: Boolean(program.enquiryOnly),
  })

  const submit = e => {
    e.preventDefault()
    onSave({
      ...form,
      baseFee: form.baseFee === '' ? null : Number(form.baseFee),
      modeFee: Number(form.modeFee || 0),
      discountAmount: Number(form.discountAmount || 0),
      taxPercent: Number(form.taxPercent || 0),
      syllabus: form.syllabusText.split('\n').map(s => s.trim()).filter(Boolean),
      learningOutcomes: form.outcomesText.split('\n').map(s => s.trim()).filter(Boolean),
      placement: {
        ...form.placement,
        fee: form.placement.fee === '' ? null : Number(form.placement.fee),
        minFee: Number(form.placement.minFee || 0),
        maxFee: Number(form.placement.maxFee || 0),
      },
      domainConfigs: form.domainConfigs.map(dc => ({
        ...dc,
        price: dc.price === '' || dc.price === null ? null : Number(dc.price),
      })),
    })
  }

  return (
    <form className="admin-editor" onSubmit={submit}>
      <h2>{categoryLabels[program.category]} Configuration</h2>
      <div className="admin-form-grid">
        <label>
          Program Name
          <input value={form.name} required maxLength={120} onChange={e => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          Duration
          <input value={form.duration} maxLength={80} onChange={e => setForm({ ...form, duration: e.target.value })} />
        </label>
        <label className="admin-span">
          Headline
          <input value={form.headline} maxLength={300} onChange={e => setForm({ ...form, headline: e.target.value })} />
        </label>
        <label className="admin-span">
          Description
          <textarea rows={2} value={form.description} maxLength={3000} onChange={e => setForm({ ...form, description: e.target.value })} />
        </label>
        <label>
          Eligibility
          <input value={form.eligibility} maxLength={1000} onChange={e => setForm({ ...form, eligibility: e.target.value })} />
        </label>
        <label>
          Certification Info
          <input value={form.certificationInfo} maxLength={1000} onChange={e => setForm({ ...form, certificationInfo: e.target.value })} />
        </label>
        <label>
          Program Image URL
          <input type="url" value={form.imageUrl} maxLength={2000} onChange={e => setForm({ ...form, imageUrl: e.target.value })} />
        </label>
        <label>
          Syllabus (one topic per line)
          <textarea rows={3} value={form.syllabusText} onChange={e => setForm({ ...form, syllabusText: e.target.value })} />
        </label>
        <label>
          Learning Outcomes (one per line)
          <textarea rows={3} value={form.outcomesText} onChange={e => setForm({ ...form, outcomesText: e.target.value })} />
        </label>
      </div>

      <h3>Pricing, Discounts &amp; Taxes</h3>
      <div className="admin-form-grid">
        <label>
          Base Fee (₹){program.category === 'offline_internship' ? ' — leave blank for Contact Us for Pricing' : ''}
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.baseFee}
            placeholder={program.category === 'offline_internship' ? 'Unconfigured' : '0'}
            onChange={e => setForm({ ...form, baseFee: e.target.value })}
          />
        </label>
        <label>
          Mode Fee (₹)
          <input type="number" min="0" step="0.01" value={form.modeFee} onChange={e => setForm({ ...form, modeFee: e.target.value })} />
        </label>
        <label>
          Approved Discount (₹)
          <input type="number" min="0" step="0.01" value={form.discountAmount} onChange={e => setForm({ ...form, discountAmount: e.target.value })} />
        </label>
        <label>
          Tax (%)
          <input type="number" min="0" max="100" step="0.01" value={form.taxPercent} onChange={e => setForm({ ...form, taxPercent: e.target.value })} />
        </label>
      </div>

      <h3>Admissions &amp; Visibility Switches</h3>
      <div className="admin-checks">
        {[
          ['published', 'Published'],
          ['admissionsOpen', 'Admissions Open'],
          ['onlineEnrollmentEnabled', 'Online Enrollment Enabled'],
          ['offlineEnrollmentEnabled', 'Offline Enrollment Enabled'],
          ['paymentsEnabled', 'Test Checkout Enabled (Live Razorpay stays OFF)'],
          ['enquiryOnly', 'Enquiry-Only Mode'],
        ].map(([key, text]) => (
          <label key={key}>
            <input type="checkbox" checked={Boolean(form[key])} onChange={e => setForm({ ...form, [key]: e.target.checked })} />
            {text}
          </label>
        ))}
      </div>

      <h3>Benefit Cards Visibility</h3>
      <div className="admin-checks">
        {form.benefits.map((b, idx) => (
          <label key={b.key || idx}>
            <input
              type="checkbox"
              checked={Boolean(b.enabled)}
              onChange={e => setForm({
                ...form,
                benefits: form.benefits.map((row, i) => (i === idx ? { ...row, enabled: e.target.checked } : row)),
              })}
            />
            {b.title}
          </label>
        ))}
      </div>

      <h3>Placement Support Policy</h3>
      <div className="admin-checks">
        <label>
          <input
            type="checkbox"
            checked={form.placement.enabled}
            onChange={e => setForm({ ...form, placement: { ...form.placement, enabled: e.target.checked } })}
          />
          Placement Support Enabled
        </label>
        <label>
          <input
            type="checkbox"
            checked={form.placement.resumePrep}
            onChange={e => setForm({ ...form, placement: { ...form.placement, resumePrep: e.target.checked } })}
          />
          Resume Preparation
        </label>
        <label>
          <input
            type="checkbox"
            checked={form.placement.mockInterviews}
            onChange={e => setForm({ ...form, placement: { ...form.placement, mockInterviews: e.target.checked } })}
          />
          Mock Interviews
        </label>
        <label>
          <input
            type="checkbox"
            checked={form.placement.interviewPrep}
            onChange={e => setForm({ ...form, placement: { ...form.placement, interviewPrep: e.target.checked } })}
          />
          Interview Preparation
        </label>
        <label>
          <input
            type="checkbox"
            checked={form.placement.jobGuidance}
            onChange={e => setForm({ ...form, placement: { ...form.placement, jobGuidance: e.target.checked } })}
          />
          Job Application Guidance
        </label>
      </div>
      <div className="admin-form-grid">
        <label>
          Placement Policy
          <select
            value={form.placement.policy}
            onChange={e => setForm({ ...form, placement: { ...form.placement, policy: e.target.value } })}
          >
            {PLACEMENT_POLICIES.map(p => <option key={p} value={p}>{p.replace(/_/g, ' ')}</option>)}
          </select>
        </label>
        <label>
          Payment Timing
          <select
            value={form.placement.paymentTiming}
            onChange={e => setForm({ ...form, placement: { ...form.placement, paymentTiming: e.target.value } })}
          >
            {PLACEMENT_PAYMENT_TIMINGS.map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
          </select>
        </label>
        <label>
          Confirmed Placement Fee (₹)
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.placement.fee}
            onChange={e => setForm({ ...form, placement: { ...form.placement, fee: e.target.value } })}
          />
        </label>
        <label>
          Min Placement Range (₹)
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.placement.minFee}
            onChange={e => setForm({ ...form, placement: { ...form.placement, minFee: e.target.value } })}
          />
        </label>
        <label>
          Max Placement Range (₹)
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.placement.maxFee}
            onChange={e => setForm({ ...form, placement: { ...form.placement, maxFee: e.target.value } })}
          />
        </label>
        <label className="admin-span">
          Placement Policy Note (No job guarantees)
          <textarea
            rows={2}
            value={form.placement.note}
            maxLength={1000}
            onChange={e => setForm({ ...form, placement: { ...form.placement, note: e.target.value } })}
          />
        </label>
      </div>

      <h3>Domain Availability &amp; Domain Pricing</h3>
      <div className="management-table">
        <table>
          <thead>
            <tr>
              <th>Domain</th>
              <th>Published</th>
              <th>Admissions Open</th>
              <th>Custom Fee Override (₹)</th>
              <th>Duration Override</th>
            </tr>
          </thead>
          <tbody>
            {form.domainConfigs.map((dc, index) => (
              <tr key={dc.domain}>
                <td>{internshipDisplayName(dc.domain)}</td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`${dc.domain} published`}
                    checked={Boolean(dc.published)}
                    onChange={e => setForm({
                      ...form,
                      domainConfigs: form.domainConfigs.map((row, i) => (i === index ? { ...row, published: e.target.checked } : row)),
                    })}
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`${dc.domain} admissions open`}
                    checked={Boolean(dc.admissionsOpen)}
                    onChange={e => setForm({
                      ...form,
                      domainConfigs: form.domainConfigs.map((row, i) => (i === index ? { ...row, admissionsOpen: e.target.checked } : row)),
                    })}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Use base fee"
                    value={dc.price ?? ''}
                    onChange={e => setForm({
                      ...form,
                      domainConfigs: form.domainConfigs.map((row, i) => (i === index ? { ...row, price: e.target.value } : row)),
                    })}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    placeholder={form.duration || 'Default'}
                    value={dc.duration || ''}
                    onChange={e => setForm({
                      ...form,
                      domainConfigs: form.domainConfigs.map((row, i) => (i === index ? { ...row, duration: e.target.value } : row)),
                    })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button className="admin-button dark" disabled={busy} style={{ marginTop: 16 }}>
        {busy ? 'Saving...' : `Save ${categoryLabels[program.category]}`}
      </button>
    </form>
  )
}

function BatchEditor({ initial, busy, onCancel, onSave }) {
  const [form, setForm] = useState({
    ...initial,
    startDate: isoDateInput(initial.startDate),
    endDate: isoDateInput(initial.endDate),
    admissionOpenDate: isoDateInput(initial.admissionOpenDate),
    admissionCloseDate: isoDateInput(initial.admissionCloseDate),
    onlineClassLink: initial.onlineClassLink || '',
    offlineLocation: initial.offlineLocation || '',
  })

  return (
    <form
      className="admin-editor"
      onSubmit={e => {
        e.preventDefault()
        onSave({ ...form, maxSeats: Number(form.maxSeats) })
      }}
    >
      <h3>{initial._id ? `Edit Batch: ${initial.code}` : 'Create Program Batch'}</h3>
      <div className="admin-form-grid">
        <label>
          Batch Name
          <input value={form.name} required maxLength={160} onChange={e => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          Batch Code
          <input value={form.code} required maxLength={40} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} />
        </label>
        <label>
          Domain
          <select value={form.domain} onChange={e => setForm({ ...form, domain: e.target.value })}>
            {studentDomains.map(d => <option key={d} value={d}>{internshipDisplayName(d)}</option>)}
          </select>
        </label>
        <label>
          Trainer
          <input value={form.trainer} required maxLength={120} onChange={e => setForm({ ...form, trainer: e.target.value })} />
        </label>
        <label>
          Start Date
          <input type="date" required value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} />
        </label>
        <label>
          End Date
          <input type="date" required value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} />
        </label>
        <label>
          Class Timing
          <input value={form.classTiming} placeholder="Mon–Fri 6:30 PM – 8:30 PM" onChange={e => setForm({ ...form, classTiming: e.target.value })} />
        </label>
        <label>
          Max Seats
          <input type="number" min="1" max="10000" required value={form.maxSeats} onChange={e => setForm({ ...form, maxSeats: e.target.value })} />
        </label>
        <label>
          Admission Opens
          <input type="date" value={form.admissionOpenDate} onChange={e => setForm({ ...form, admissionOpenDate: e.target.value })} />
        </label>
        <label>
          Admission Closes
          <input type="date" value={form.admissionCloseDate} onChange={e => setForm({ ...form, admissionCloseDate: e.target.value })} />
        </label>
        <label>
          Online Class Link (hidden publicly until unlocked)
          <input type="url" value={form.onlineClassLink} onChange={e => setForm({ ...form, onlineClassLink: e.target.value })} />
        </label>
        <label>
          Offline Classroom Location
          <input value={form.offlineLocation} onChange={e => setForm({ ...form, offlineLocation: e.target.value })} />
        </label>
        <label>
          Status
          <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
            {PROGRAM_BATCH_STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
          </select>
        </label>
      </div>
      <div className="admin-checks">
        <label>
          <input type="checkbox" checked={Boolean(form.active)} onChange={e => setForm({ ...form, active: e.target.checked })} />
          Batch Active
        </label>
      </div>
      <div className="admin-actions">
        <button className="admin-button dark" disabled={busy}>Save Batch</button>
        <button type="button" className="admin-button light" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function ProgramSpecialAccessPanel({ enrollment, busy, onClose, onSubmit }) {
  const [mode, setMode] = useState('grant_free')
  const [amountRupees, setAmountRupees] = useState('')
  const [method, setMethod] = useState('UPI')
  const [transactionReference, setTransactionReference] = useState('')
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10))
  const [reason, setReason] = useState('')

  const activeGrants = (enrollment.adminAccessGrants || []).filter(g => g.active)
  const pendingCustom = (enrollment.adminAccessGrants || []).filter(g => g.accessSource === 'ADMIN_CUSTOM_PAYMENT' && g.paymentStatus === 'Pending')

  const handleSubmit = e => {
    e.preventDefault()
    onSubmit({
      action: mode,
      amountRupees,
      method,
      transactionReference,
      paymentDate,
      reason,
      idempotencyKey: crypto.randomUUID(),
    })
  }

  return (
    <div className="admin-editor" style={{ marginTop: 16 }}>
      <div className="admin-toolbar">
        <h3>Special Access: {enrollment.student?.fullName} — {internshipDisplayName(enrollment.domain)}</h3>
        <button type="button" className="admin-button light" onClick={onClose}>Close</button>
      </div>
      <div className="special-access-options" style={{ marginBottom: 12 }}>
        <button type="button" className={`admin-button ${mode === 'grant_free' ? 'dark' : 'light'}`} onClick={() => setMode('grant_free')}>Grant Free Access</button>
        <button type="button" className={`admin-button ${mode === 'save_custom' ? 'dark' : 'light'}`} onClick={() => setMode('save_custom')}>Custom Amount Agreement</button>
        <button type="button" className={`admin-button ${mode === 'confirm_offline_payment' ? 'dark' : 'light'}`} onClick={() => setMode('confirm_offline_payment')}>Confirm Offline Payment</button>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="admin-form-grid">
          {mode !== 'grant_free' && (
            <label>
              Amount (₹)
              <input type="number" min="1" step="0.01" required value={amountRupees} onChange={e => setAmountRupees(e.target.value)} />
            </label>
          )}
          {mode === 'confirm_offline_payment' && (
            <>
              <label>
                Method
                <select value={method} onChange={e => setMethod(e.target.value)}>
                  <option>UPI</option>
                  <option>Bank Transfer</option>
                  <option>Cash</option>
                </select>
              </label>
              <label>
                Transaction Reference
                <input required={method !== 'Cash'} value={transactionReference} onChange={e => setTransactionReference(e.target.value)} />
              </label>
              <label>
                Payment Date
                <input type="date" required value={paymentDate} onChange={e => setPaymentDate(e.target.value)} />
              </label>
            </>
          )}
          <label className="admin-span">
            Reason / Note
            <input value={reason} maxLength={500} onChange={e => setReason(e.target.value)} />
          </label>
        </div>
        <button className="admin-button dark" disabled={busy}>Apply Special Access</button>
      </form>

      {pendingCustom.map(g => (
        <div key={g._id} style={{ marginTop: 12, padding: 10, border: '1px solid var(--border)' }}>
          <span>Pending Custom Agreement: {formatInr((g.agreedAmountPaise || 0) / 100)}</span>{' '}
          <button
            type="button"
            className="admin-button light"
            disabled={busy}
            onClick={() => onSubmit({
              action: 'confirm_custom',
              grantId: g._id,
              method: 'Cash',
              paymentDate: new Date().toISOString().slice(0, 10),
            })}
          >
            Confirm Cash Received
          </button>
        </div>
      ))}

      {activeGrants.map(g => (
        <div key={g._id} style={{ marginTop: 10 }}>
          <span>Active Grant ({g.accessSource})</span>{' '}
          <button
            type="button"
            className="admin-button light"
            disabled={busy}
            onClick={() => {
              const revokeReason = window.prompt('Reason for revoking access?')
              if (revokeReason) onSubmit({ action: 'revoke_grant', grantId: g._id, reason: revokeReason })
            }}
          >
            Revoke Access
          </button>
        </div>
      ))}
    </div>
  )
}

function EnrollmentDetailsEditor({ enrollment, batches, busy, onClose, onSave }) {
  const [status, setStatus] = useState(enrollment.status)
  const [batchId, setBatchId] = useState(enrollment.batch?._id || '')
  const [trainerName, setTrainerName] = useState(enrollment.trainerName || '')
  const [classSchedule, setClassSchedule] = useState(enrollment.classSchedule || '')
  const [offlineLocation, setOfflineLocation] = useState(enrollment.offlineLocation || '')
  const [placementStatus, setPlacementStatus] = useState(enrollment.placementStatus || 'Not Applicable')
  const [certificateStatus, setCertificateStatus] = useState(enrollment.certificateStatus || 'Pending')
  const [attendedSessions, setAttendedSessions] = useState(enrollment.attendanceSummary?.attendedSessions ?? 0)
  const [totalSessions, setTotalSessions] = useState(enrollment.attendanceSummary?.totalSessions ?? 0)

  return (
    <form
      className="admin-editor"
      style={{ marginTop: 16 }}
      onSubmit={e => {
        e.preventDefault()
        onSave({
          status,
          batchId: batchId || undefined,
          trainerName,
          classSchedule,
          offlineLocation,
          placementStatus,
          certificateStatus,
          attendanceSummary: {
            attendedSessions: Number(attendedSessions),
            totalSessions: Number(totalSessions),
          },
        })
      }}
    >
      <div className="admin-toolbar">
        <h3>Enrollment Details: {enrollment.student?.fullName}</h3>
        <button type="button" className="admin-button light" onClick={onClose}>Close</button>
      </div>
      <div className="admin-form-grid">
        <label>
          Enrollment Status
          <select value={status} onChange={e => setStatus(e.target.value)}>
            {PROGRAM_ENROLLMENT_STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
          </select>
        </label>
        <label>
          Assigned Batch
          <select value={batchId} onChange={e => setBatchId(e.target.value)}>
            <option value="">Unassigned</option>
            {batches.map(b => <option key={b._id} value={b._id}>{b.name} ({b.code})</option>)}
          </select>
        </label>
        <label>
          Trainer Name
          <input value={trainerName} onChange={e => setTrainerName(e.target.value)} />
        </label>
        <label>
          Class Schedule
          <input value={classSchedule} onChange={e => setClassSchedule(e.target.value)} />
        </label>
        {enrollment.learningMode === 'Offline' && (
          <label className="admin-span">
            Offline Classroom Location
            <input value={offlineLocation} onChange={e => setOfflineLocation(e.target.value)} />
          </label>
        )}
        <label>
          Placement Status
          <select value={placementStatus} onChange={e => setPlacementStatus(e.target.value)}>
            {['Not Applicable', 'Pending Policy Confirmation', 'Opted Out', 'Enrolled', 'In Progress', 'Completed'].map(st => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </label>
        <label>
          Certificate Status
          <select value={certificateStatus} onChange={e => setCertificateStatus(e.target.value)}>
            {['Pending', 'Eligible', 'Issued'].map(st => <option key={st} value={st}>{st}</option>)}
          </select>
        </label>
        <label>
          Attended Sessions
          <input type="number" min="0" value={attendedSessions} onChange={e => setAttendedSessions(e.target.value)} />
        </label>
        <label>
          Total Sessions
          <input type="number" min="0" value={totalSessions} onChange={e => setTotalSessions(e.target.value)} />
        </label>
      </div>
      <button className="admin-button dark" disabled={busy}>Save Enrollment</button>
    </form>
  )
}
