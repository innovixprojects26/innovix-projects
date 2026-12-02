import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { createServer } from 'vite'

test('all eight internship cards/details show editable prices, payment states and the four learning steps', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
  try {
    const { SiteContext, initialSite } = await vite.ssrLoadModule('/src/site-context.js')
    const { StudentSessionContext } = await vite.ssrLoadModule('/src/student-session-context.js')
    const { Internships } = await vite.ssrLoadModule('/src/App.jsx')
    const { InternshipDetail, InternshipFee, PaymentSection } = await vite.ssrLoadModule('/src/InternshipCourse.jsx')
    const { default: InternshipLiveCheckout } = await vite.ssrLoadModule('/src/InternshipLiveCheckout.jsx')
    const { default: InternshipTestCheckout } = await vite.ssrLoadModule('/src/InternshipTestCheckout.jsx')
    const { LearningStages } = await vite.ssrLoadModule('/src/StudentLearning.jsx')
    const { PaymentAvailabilityMessage } = await vite.ssrLoadModule('/src/InternshipPaymentAvailability.jsx')
    const render = (child, route = '/', site = initialSite, session = { student: null, loading: false }) => renderToString(h(MemoryRouter, { initialEntries: [route] }, h(SiteContext.Provider, { value: site }, h(StudentSessionContext.Provider, { value: session }, child)))).replaceAll('<!-- -->', '')
    assert.ok(render(h(PaymentAvailabilityMessage)).includes('Checking online payment availability...'))
    assert.ok(render(h(PaymentAvailabilityMessage, { availability: { available: false, message: 'Online internship payments are not activated. Please contact support before paying.' } })).includes('Online internship payments are not activated. Please contact support before paying.'))
    assert.ok(render(h(PaymentAvailabilityMessage, { availability: { available: true, message: 'Online payment verification is configured.' } })).includes('Online payment verification is configured.'))
    assert.ok(render(h(PaymentAvailabilityMessage, { error: 'Payment availability could not be checked.' })).includes('Payment availability could not be checked.'))
    const extractDomainCards = html => [...html.matchAll(/<article class="ip-domain-card[^"]*"[\s\S]*?<\/article>/g)].map(match => ({
      name: (match[0].match(/<h3 class="ip-dc-name">([^<]+)<\/h3>/)?.[1] || '').replaceAll('&amp;', '&'),
      price: match[0].match(/<span class="ip-dc-price">([^<]+)<\/span>/)?.[1] || '',
    }))
    const cards = render(h(Internships))
    const expected = ['Frontend Developer', 'UI/UX Designer', 'Python Developer', 'Content Creation', 'Cyber Security', 'Full Stack Development', 'Data Analyst', 'AI & Machine Learning']
    const { internshipDisplayName } = await vite.ssrLoadModule('/src/approved-internships.js')
    assert.deepEqual(initialSite.domains.map(domain => internshipDisplayName(domain.name)), expected)
    const renderedDomainCards = extractDomainCards(cards)
    assert.equal(renderedDomainCards.length, 8)
    assert.deepEqual(renderedDomainCards.map(card => card.name), expected)
    assert.equal(new Set(renderedDomainCards.map(card => card.name)).size, 8)
    assert.ok(renderedDomainCards.every(card => card.price === '₹499'))
    assert.ok(cards.includes('View program details'))
    assert.ok(cards.includes('href="/internships/Frontend%20Developer"'))
    assert.ok(!cards.includes('Premium AI Tools'))
    assert.ok(!cards.includes('Save ₹300'))
    assert.ok(!cards.includes('₹799'))
    let previous = -1
    for (const name of expected) {
      const position = cards.indexOf(name.replaceAll('&', '&amp;'))
      assert.ok(position > previous, name)
      previous = position
    }
    // Retain the fee component's discount coverage without restoring the retired track.
    const premiumFee = render(h(InternshipFee, { price: 499, premium: true }))
    assert.ok(premiumFee.includes('<del>₹799</del>'))
    assert.ok(premiumFee.includes('Save ₹300'))
    for (const domain of initialSite.domains) {
      const detail = render(h(Routes, null, h(Route, { path: '/internships/:domain', element: h(InternshipDetail) })), `/internships/${encodeURIComponent(domain.name)}`)
      assert.ok(detail.includes('₹499'), domain.name)
      assert.ok(detail.includes('Learning access is granted only after the server verifies your payment'))
      assert.ok(detail.includes('Sign in to continue'))
      assert.ok(!detail.includes('Pay Securely with Razorpay'))
      assert.ok(!detail.includes('TEST MODE'))
      assert.ok(!detail.includes('checkout.razorpay'))
      assert.ok(detail.includes('Videos → Tasks → Projects → Certificate'))
      assert.ok(detail.includes(internshipDisplayName(domain.name).replaceAll('&', '&amp;')))
      if (domain.name === 'Data Analytics') assert.ok(!detail.includes('<h1>Data Analytics</h1>'))
    }
    const disabledDetail = render(
      h(Routes, null, h(Route, { path: '/internships/:domain', element: h(InternshipDetail) })),
      '/internships/Python%20Developer',
      { ...initialSite, settings: { ...initialSite.settings, internshipsEnabled: false } }
    )
    assert.ok(disabledDetail.includes('Internship unavailable.'))
    const edited = { ...initialSite, domains: initialSite.domains.map((item, index) => ({ ...item, price: index === 0 ? 799 : 499 })) }
    const editedCards = render(h(Internships), '/', edited)
    const temporary = { ...initialSite, domains: initialSite.domains.map(item => ({ ...item, price: item.name === 'Frontend Developer' ? 100 : item.price })) }
    const temporaryCards = render(h(Internships), '/', temporary)
    const tempRendered = extractDomainCards(temporaryCards)
    assert.equal(tempRendered.filter(card => card.price === '₹100').length, 1)
    assert.equal(tempRendered.filter(card => card.price === '₹499').length, 7)
    assert.equal(temporaryCards.match(/<span class="ip-ec-fee-amount">([^<]+)<\/span>/)?.[1], '₹100')
    const temporaryDetail = render(h(Routes, null, h(Route, { path: '/internships/:domain', element: h(InternshipDetail) })), '/internships/Frontend%20Developer', temporary)
    assert.ok(temporaryDetail.includes('₹100'))
    assert.ok(!temporaryDetail.includes('₹499'))
    const editedRendered = extractDomainCards(editedCards)
    assert.equal(editedRendered.filter(card => card.price === '₹499').length, 7)
    assert.equal(editedRendered.filter(card => card.price === '₹799').length, 1, 'One independently edited domain price')
    assert.equal(editedCards.match(/<span class="ip-ec-fee-amount">([^<]+)<\/span>/)?.[1], '₹799')
    for (const status of ['Not Paid', 'Pending', 'Paid']) {
      const payment = render(h(PaymentSection, { domain: 'Python Developer', payment: { fee: 499, status, gatewayEnabled: false } }))
      assert.ok(payment.includes(`Payment status: <strong>${status}</strong>`))
      assert.ok(!payment.includes('checkout.razorpay'))
      assert.ok(!payment.includes('Pay Securely with Razorpay'))
      assert.ok(!payment.includes('TEST MODE'))
      assert.ok(!payment.includes('Open Recorded Classes'))
      assert.ok(payment.includes('Learning access is granted only after the server verifies your payment'))
      assert.ok(payment.includes('Sign in to continue'))
    }
    const studentSession = {
      student: { studentId: 'STU-1', fullName: 'Test Student', email: 'student@example.invalid', internshipDomain: 'Python Developer' },
      csrfToken: 'csrf-test-token',
      loading: false,
    }
    assert.equal(render(h(InternshipLiveCheckout, { domain: 'Python Developer' })), '')
    assert.equal(render(h(InternshipTestCheckout, { domain: 'Python Developer' })), '')
    const signedInPayment = render(
      h(PaymentSection, { domain: 'Python Developer', payment: { fee: 499, gatewayEnabled: false } }),
      '/internships/Python%20Developer?paymentMode=test',
      initialSite,
      studentSession
    )
    assert.ok(!signedInPayment.includes('Pay Securely with Razorpay'), 'Live pay button stays hidden until server availability & recovery confirm')
    assert.ok(!signedInPayment.includes('Razorpay test checkout'), 'Test checkout stays disabled outside localhost browser test mode')
    assert.ok(!signedInPayment.includes('Open Internship Learning'))
    assert.ok(!signedInPayment.includes('Open Recorded Classes'))
    assert.ok(!signedInPayment.includes('checkout.razorpay'))
    assert.ok(signedInPayment.includes('Learning access is granted only after the server verifies your payment'))
    const previousSessionStorage = globalThis.sessionStorage
    const store = new Map()
    globalThis.sessionStorage = {
      getItem: key => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: key => store.delete(key),
    }
    try {
      const liveCheckout = render(
        h(InternshipLiveCheckout, { domain: 'Python Developer' }),
        '/internships/Python%20Developer',
        initialSite,
        studentSession
      )
      assert.ok(liveCheckout.includes('aria-label="Razorpay live checkout"'))
      assert.ok(liveCheckout.includes('Checking live payment availability...'))
      assert.ok(!liveCheckout.includes('Pay Securely with Razorpay'))
      assert.ok(!liveCheckout.includes('Start Payment'))
      assert.ok(!liveCheckout.includes('Go to Learning Dashboard'))
      store.set(
        'innovix-live-verification:STU-1:Python Developer',
        JSON.stringify({ razorpay_order_id: 'order_123', razorpay_payment_id: 'pay_123' })
      )
      const recoveryCheckout = render(
        h(InternshipLiveCheckout, { domain: 'Python Developer' }),
        '/internships/Python%20Developer',
        initialSite,
        studentSession
      )
      assert.ok(recoveryCheckout.includes('aria-label="Razorpay live checkout"'))
      assert.ok(!recoveryCheckout.includes('Pay Securely with Razorpay'))
      assert.ok(!recoveryCheckout.includes('Start Payment'))
      assert.ok(!recoveryCheckout.includes('Go to Learning Dashboard'))
    } finally {
      if (previousSessionStorage === undefined) delete globalThis.sessionStorage
      else globalThis.sessionStorage = previousSessionStorage
    }
    assert.equal(
      render(
        h(InternshipTestCheckout, { domain: 'Python Developer' }),
        '/internships/Python%20Developer?paymentMode=test',
        initialSite,
        studentSession
      ),
      ''
    )
    const tracker = render(h(LearningStages, { stages: { steps: ['Videos', 'Tasks', 'Projects', 'Certificate'].map((name, i) => ({ name, status: i === 0 ? 'Completed' : i === 1 ? 'In Progress' : 'Locked', total: 2, completed: i === 0 ? 2 : 0, message: 'Actual recorded progress', href: `/student/${name.toLowerCase()}` })) } }))
    for (const status of ['Locked', 'In Progress', 'Completed']) assert.ok(tracker.includes(status))
    assert.ok(tracker.includes('2/2 required videos'))
    assert.ok(!tracker.includes('href="/student/projects"'), 'Locked stages have no action link')
    assert.ok(!tracker.includes('href="/student/certificate"'), 'Locked certificate stage has no action link')
  } finally { await vite.close() }
})
