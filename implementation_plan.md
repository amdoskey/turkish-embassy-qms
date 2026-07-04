# Migrate Frontend State to Networked Backend

This plan outlines the steps to transition the QMS React frontend from its local, mocked state to a real-time networked client-server architecture using the newly deployed Node.js SQLite backend.

## User Review Required

> [!WARNING] 
> Because we are switching from synchronous local functions to asynchronous HTTP requests, there may be slight mechanical delays on UI interactions (like pressing "Call Next"). We will add basic `async/await` handling, but I recommend testing the responsiveness.

## Open Questions

> [!NOTE] 
> The backend schema returns fields like `ticket_number` and `created_at`, while our frontend React components expect `number` and `timestamp`. To avoid rewriting every single React component, I plan to add a simple mapping layer inside `qmsState.tsx` to automatically translate backend fields to the existing frontend structure. Is this acceptable, or would you prefer I rewrite all frontend components to use the exact backend database column names?

## Proposed Changes

### `qmsState.tsx`
- **Socket.io Integration**: Import `io` from `socket.io-client` and establish a connection to `http://localhost:5000`.
- **Event Listeners**: Listen to `QUEUE_UPDATED` (to trigger fetching the latest tickets and `/api/metrics`) and `TICKET_CALLED` (to trigger the `playChime()`, `speakTicket()`, and `setLatestCalledTicket` alert UI).
- **Backend Fetching**: Update `issueNewTicket(serviceId)` to asynchronously `POST` to `/api/tickets/create`.
- **Backend Calling**: Update `callNextTicket(counterId)` to asynchronously `POST` to `/api/tickets/call`.
- **Data Mapping**: Ensure tickets fetched from `/api/tickets` map `ticket_number` -> `number`, `category` -> `serviceId`, and `created_at` -> `timestamp` so the rest of the app doesn't break. Add a `metrics` state object to hold backend metrics.

### `VisitorKiosk.tsx`
#### [MODIFY] [VisitorKiosk.tsx](file:///C:/Users/HelpTech/antigravity/Turkish-Embassy-Erbil-QMS/src/components/VisitorKiosk.tsx)
- Update `handleServiceSelect` to cleanly `await issueNewTicket(...)` and use the JSON response from the server rather than the synchronous local mock.

### `OperatorPanel.tsx`
#### [MODIFY] [OperatorPanel.tsx](file:///C:/Users/HelpTech/antigravity/Turkish-Embassy-Erbil-QMS/src/components/OperatorPanel.tsx)
- Add `async` to the `callNextTicket` handler wrappers to smoothly dispatch the backend network call when an operator hits the button.

### `AdminDashboard.tsx`
#### [MODIFY] [AdminDashboard.tsx](file:///C:/Users/HelpTech/antigravity/Turkish-Embassy-Erbil-QMS/src/components/AdminDashboard.tsx)
- Plumb the new real backend `metrics` state into the "Total Tickets Today" and "Currently Waiting" top cards, rather than calculating them by manually counting array items.

## Verification Plan

### Automated Tests
- N/A

### Manual Verification
- We will boot the Kiosk, generate a ticket, and verify the `POST /api/tickets/create` succeeds and the ticket prints.
- We will boot the Operator panel, call a ticket, and verify the Kiosk TV chimes, speaks, and blinks.
- We will check the Admin dashboard to ensure it accurately polls the total ticket volume.
