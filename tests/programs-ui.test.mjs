import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createServer } from 'vite'

test('ProgramsEnrollPage, ProgramsAdmin, StudentDashboard integration, and safeStudentReturnTo', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  try {
    const { SiteContext, initialSite } = await vite.ssrLoadModule('/src/site-context.js')
    const { StudentSessionContext } = await vite.ssrLoadModule('/src/student-session-context.js')
    const { default: ProgramsEnrollPage } = await vite.ssrLoadModule('/src/ProgramsEnrollPage.jsx')
    const { ProgramsAdmin } = await vite.ssrLoadModule('/src/ProgramsAdmin.jsx')
    const { AdminApp } = await vite.ssrLoadModule('/src/Admin.jsx')
    const { StudentDashboard } = await vite.ssrLoadModule('/src/StudentDashboard.jsx')
    const { safeStudentReturnTo } = await vite.ssrLoadModule('/src/student-api.js')

    const renderWith = (node, route = '/programs/enroll') => renderToString(
      createElement(
        MemoryRouter,
        { initialEntries: [route] },
        createElement(
          SiteContext.Provider,
          { value: initialSite },
          createElement(StudentSessionContext.Provider, { value: { student: null, csrfToken: '', loading: false } }, node)
        )
      )
    )

    // 1. Online Course view
    const onlineCourseHtml = renderWith(createElement(ProgramsEnrollPage), '/programs/enroll?category=online_course&domain=Full%20Stack%20Development')
    assert.ok(onlineCourseHtml.includes('Build Your Tech Career with'))
    assert.ok(onlineCourseHtml.includes('Choose Your Program'))
    assert.ok(onlineCourseHtml.includes('22,000'))
    assert.ok(onlineCourseHtml.includes('https%3A%2F%2Finnovixprojects.sempraxis.com%2Fprograms%2Fenroll'))
    assert.ok(!onlineCourseHtml.includes('localhost'))

    // 2. Offline Course view
    const offlineCourseHtml = renderWith(createElement(ProgramsEnrollPage), '/programs/enroll?category=offline_course')
    assert.ok(offlineCourseHtml.includes('25,000'))
    assert.ok(offlineCourseHtml.includes('50,000 onwards'))
    assert.ok(offlineCourseHtml.includes('Policy Pending Confirmation'))

    // 3. Online Internship view
    const onlineInternHtml = renderWith(createElement(ProgramsEnrollPage), '/programs/enroll?category=online_internship')
    assert.ok(onlineInternHtml.includes('499'))
    assert.ok(onlineInternHtml.includes('Enroll in Online Internship'))

    // 4. Offline Internship view
    const offlineInternHtml = renderWith(createElement(ProgramsEnrollPage), '/programs/enroll?category=offline_internship')
    assert.ok(offlineInternHtml.includes('Contact Us for Pricing'))

    // 5. ProgramsAdmin renders all 4 category tabs
    const programsAdminHtml = renderWith(createElement(ProgramsAdmin), '/admin/programs')
    for (const tab of ['Online Courses', 'Offline Courses', 'Online Internships', 'Offline Internships']) {
      assert.ok(programsAdminHtml.includes(tab), tab)
    }

    // 6. AdminApp routes include /admin/programs
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => 'test-admin-token' } })
    const adminShellHtml = renderToString(
      createElement(
        MemoryRouter,
        { initialEntries: ['/admin'] },
        createElement(Routes, null, createElement(Route, { path: '/admin/*', element: createElement(AdminApp) }))
      )
    )
    assert.ok(adminShellHtml.includes('href="/admin/programs"'))

    // 7. StudentDashboard continues rendering safely
    const student = { studentId: 'INX-UI', fullName: 'UI Tester', internshipDomain: 'Content Creation', college: 'Test', course: 'B.Tech', yearOfStudy: '3rd Year' }
    const dashboardHtml = renderToString(
      createElement(
        MemoryRouter,
        { initialEntries: ['/student'] },
        createElement(
          SiteContext.Provider,
          { value: initialSite },
          createElement(StudentSessionContext.Provider, { value: { student, csrfToken: 'a'.repeat(64) } }, createElement(StudentDashboard))
        )
      )
    )
    assert.ok(dashboardHtml.includes('Welcome, UI Tester'))

    // 8. safeStudentReturnTo preserves /programs/enroll and blocks open redirects
    assert.equal(safeStudentReturnTo('/programs/enroll?category=online_course&domain=Python%20Developer'), '/programs/enroll?category=online_course&domain=Python%20Developer')
    assert.equal(safeStudentReturnTo('//evil.example/steal'), '/student')
    assert.equal(safeStudentReturnTo('https://evil.example'), '/student')
  } finally {
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage)
    else delete globalThis.localStorage
    await vite.close()
  }
})
