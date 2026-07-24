# SchoolMate to ClassMap Schedule Transfer Design

## Goal

Reuse the existing SchoolMate photo-analysis experience and let students send
reviewed extracted schedules to ClassMap. Each schedule is explicitly marked
as either a private personal schedule or a proposed class schedule. SchoolMate
does not directly publish class schedules.

## Scope

- Keep the existing SchoolMate upload page, progress steps, preview, OCR,
  metadata, and schedule review-card layout.
- Keep the existing FastAPI analysis server and deploy it to Cloud Run.
- Add ClassMap target controls to each SchoolMate analysis-result card.
- Add a single send-back action after the student chooses targets.
- Open SchoolMate from ClassMap in the same tab and return to ClassMap for the
  final confirmation.
- Retain uploaded originals privately for 90 days. Do not expose a public
  history page in the SchoolMate navigation.

Out of scope: a new SchoolMate design, Classroom import, automatic publishing,
public analysis history, and direct writes from SchoolMate to shared schedules.

## Deployment Boundary

SchoolMate has two deployable parts:

1. The existing React frontend is deployed as a separate Firebase Hosting site
   in the `suhang-moa-2026` Firebase project.
2. The existing FastAPI backend is deployed to Cloud Run. It handles upload,
   OCR, Gemini analysis, temporary analysis records, and authenticated
   submission of a transfer payload.

ClassMap remains deployed at `suhang-moa-2026.web.app`. The SchoolMate site has
its own Hosting URL and is only entered through a ClassMap transfer session.

## Transfer Session

ClassMap creates a one-time transfer document before navigating to SchoolMate.
The document stores the current ClassMap anonymous-auth UID, the selected class
ID, creation time, expiration time, and status. A random 256-bit transfer token
is generated server-side, stored only as a hash, and included in the initial
SchoolMate URL. The token expires after 30 minutes.

The URL contains the transfer ID and token only for the handoff. SchoolMate
removes the token from the visible address after reading it, sets
`Referrer-Policy: no-referrer`, and never logs the raw token.

SchoolMate sends selected, edited results to a FastAPI transfer endpoint. The
backend validates the token hash, expiration, and payload before writing the
result to Firestore. The browser cannot write transfer documents directly.

When returning to ClassMap, the original ClassMap UID retrieves its own pending
transfer through a callable endpoint. The result is then marked consumed and
cannot be retrieved again.

## User Flow

1. A student opens the ClassMap floating schedule menu and selects family-notice
   analysis.
2. ClassMap creates a transfer session for the remembered grade and class, then
   navigates in the same tab to SchoolMate's existing upload screen.
3. The student uploads a notice and runs the unchanged SchoolMate analysis.
4. On the unchanged SchoolMate review screen, every extracted event keeps its
   edit controls. It additionally has two mutually exclusive target buttons:
   `Add to my schedule` and `Suggest to class`.
5. A fixed review action shows the selected count and provides `Send to
   ClassMap`. It is disabled until at least one valid event has a target.
6. SchoolMate submits the selected cards as a one-time transfer and navigates
   back to ClassMap.
7. ClassMap shows a compact import confirmation view. Personal items can be
   edited and saved to the user's local schedule. Class items can be edited,
   given the existing proposal nickname, and submitted to the moderation queue.
8. Only an administrator can approve a class proposal into the shared calendar.

## UI Changes

### ClassMap

- Keep the visible `Add schedule` floating button and its existing personal and
  class-proposal actions.
- Replace the internal image-analysis modal action with a same-tab navigation
  to SchoolMate.
- Add a return-only confirmation view. It is not a new photo-analysis UI and
  does not display or upload the original image.
- Remove the old in-ClassMap image-analysis modal, its client service, and the
  no-longer-needed image-analysis Firebase Functions and rules once the external
  flow is verified.

### SchoolMate

- Preserve the existing navigation styling, upload page, analysis stepper,
  document metadata, OCR panel, and event cards.
- Hide or remove unrelated SchoolMate destination features from navigation:
  dashboard, calendar, saved documents, and analysis history.
- Replace the previous save-to-SchoolMate calendar actions with per-card
  ClassMap target buttons and one `Send to ClassMap` action.
- Display the receiving class in a non-editable label so the student knows
  which class will receive a proposal.

## Data and Validation

An item sent to ClassMap contains title, subject, type, description, due date,
and target. Target is exactly `personal` or `proposal`.

An item cannot be sent unless it has a non-empty title and a valid date. A
proposal also requires the existing ClassMap nickname at the final confirmation
step. Class ID always comes from the transfer session, never from a field that
SchoolMate lets the student edit.

Original image objects and analysis records are private. They are attached to a
server-side record, have no public listing endpoint, and are deleted after 90
days by a scheduled backend cleanup task. Derived transfer data is deleted when
consumed or when its 30-minute TTL expires.

## Failure Behavior

- Expired, consumed, or invalid sessions show a clear return-to-ClassMap action
  and never expose another student's transfer.
- A failed upload or Gemini analysis leaves the current SchoolMate upload UI
  usable for retry.
- A failed transfer keeps the reviewed cards in the browser so the student can
  retry without rerunning analysis.
- If ClassMap cannot load the returned transfer, it does not create personal
  schedules or class proposals. It reports the error and offers retry.
- Re-opening a consumed return URL does not duplicate schedules or proposals.

## Security

- Gemini API key is a Cloud Run secret and is not bundled into either frontend.
- Cloud Run validates allowed file type and size before analysis.
- Transfer documents are inaccessible to web clients through Firestore rules.
- The token is high entropy, short lived, hashed at rest, and accepted only for
  a pending session.
- ClassMap verifies the original UID before returning submitted data.
- Rate limits apply to image analysis and transfer submission endpoints.

## Verification

- Unit tests cover transfer payload validation, expiration, consumed-session
  protection, per-card target selection, and disabled send states.
- Frontend tests cover ClassMap redirect construction and return confirmation.
- FastAPI endpoint tests cover valid and invalid token submissions.
- End-to-end testing covers upload, analysis using a controlled provider stub,
  mixed personal/proposal selection, return, confirmation, and duplicate-return
  protection.
- Deployment smoke tests confirm the separate Hosting site, Cloud Run API
  health endpoint, ClassMap redirect, and return route all load without a blank
  page.
