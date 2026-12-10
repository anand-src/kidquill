## UI Pro Max Stack Guidelines
**Stack:** react | **Query:** responsive navigation accessible components performance
**Source:** stacks/react.csv | **Found:** 3 results

### Result 1
- **Category:** Accessibility
- **Guideline:** Use semantic HTML
- **Description:** Use semantic HTML elements for their intended behavior.
- **Do:** button for clicks nav for navigation
- **Don't:** div with onClick for buttons
- **Code Good:** <button onClick={...}>
- **Code Bad:** <div onClick={...}>
- **Severity:** High
- **Docs URL:** https://react.dev/reference/react-dom/components#all-html-components
- **Applies To:** react 19.2.x
- **Status:** active
- **Verified At:** 2026-08-13

### Result 2
- **Category:** Performance
- **Guideline:** Lazy load components
- **Description:** Use React.lazy for code splitting
- **Do:** lazy() for routes and heavy components
- **Don't:** Import everything upfront
- **Code Good:** const Page = lazy(() => import('./Page'))
- **Code Bad:** import Page from './Page'
- **Severity:** Medium
- **Docs URL:** https://react.dev/reference/react/lazy
- **Applies To:** react 19.2.x
- **Status:** active
- **Verified At:** 2026-08-13

### Result 3
- **Category:** Testing
- **Guideline:** Use testing-library queries
- **Description:** Use accessible queries
- **Do:** getByRole getByLabelText
- **Don't:** getByTestId for everything
- **Code Good:** getByRole('button')
- **Code Bad:** getByTestId('submit-btn')
- **Severity:** Medium
- **Docs URL:** https://testing-library.com/docs/queries/about#priority
- **Applies To:** react 19.2.x
- **Status:** active
- **Verified At:** 2026-08-13

