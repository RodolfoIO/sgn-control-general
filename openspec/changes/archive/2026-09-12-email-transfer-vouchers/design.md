## Context

See `proposal.md` for motivation and the accompanying delta specs for the behavior contract. Today the inventory page confirms a draft with a browser prompt for `fecha_traslado`; the print route renders the SGN-FOR-13 document only after confirmation. The application already uses Supabase RPCs with permission checks, while its only Edge Function establishes the existing Deno function conventions. The supplied Google Apps Script endpoint accepts server-side JSON, base64 PDF attachments, HTML, an API key, and reports the real result through `success` in its JSON body.

## Goals / Non-Goals

**Goals:**

- Replace the manual confirmation prompt with a deliberate mail-delivery flow for inventory vouchers.
- Keep Google Apps Script credentials server-only and make the backend, not browser input, authoritative for voucher data, recipients and required CC.
- Produce a reusable PDF representation from the same voucher detail used by the official printable form.
- Make the state transition resistant to concurrent sends and provider errors.

**Non-Goals:**

- Building a general-purpose mail platform, email history UI, delivery/open tracking, or support for attachment formats other than the voucher PDF.
- Updating `rrhh.contacto` records from the voucher workflow.
- Changing the current physical-receipt, inventory-delivery or document-link milestones after a voucher is transferred.

## Decisions

### Delivery boundary: invoke an authenticated Supabase Edge Function

The frontend will invoke a dedicated function with the voucher ID, selected `to`/`cc` values and the generated PDF encoded for transport. The function will validate the caller JWT and the same inventory-edit authorization used by voucher mutations, reload the voucher and assets through trusted database access, normalize/deduplicate email addresses, append the fixed CC, construct the HTML email, and call Apps Script. The Apps Script URL and API key will be deployed as Supabase function secrets; they are never a `VITE_*` value or client payload.

This separates the external credential and institutional message from untrusted browser data. Calling Apps Script directly from React was rejected because it would expose the API key and make CORS/error handling dependent on the provider.

### Recipient resolution and dialog behavior

The function will expose a recipient-preview mode (or a companion protected read operation) that resolves contacts by `colaborador_id`: use non-empty institutional email first, otherwise a non-empty personal email. The dialog will start with the destination responsible's resolved address in `to`, present available contacts as suggestions, and support typed, validated addresses in `to` and `cc`. It will show the permanent compliance copy as fixed; the server will still append it so a modified client cannot omit it.

The data query will select only the minimal contact and collaborator fields required for display. A frontend-only contact query was rejected because recipient preference and access policy must be enforced consistently at the delivery boundary.

### PDF generation, preview and dispatch

Extract the SGN-FOR-13 content into a reusable voucher-document component/model and generate a letter-sized PDF on demand, independently of email delivery. The user can open the PDF from a draft or transferred voucher without sending it. The browser sends the same PDF with a correlation-based filename to the Edge Function, which validates its type, size and base64 decoding before forwarding it as the sole Apps Script attachment. The document generator uses the current Guatemala date for a draft preview and the persisted `fecha_traslado` for a transferred voucher.

Server-side rendering was rejected because the current Deno Edge Function runtime has no established HTML-to-PDF renderer and a headless browser would add substantial deployment weight. Sharing the document data/component prevents a separate, divergent email attachment layout.

### State transition and idempotency

Add a protected database operation that reserves a voucher for delivery and associates the attempt with an idempotency key. For a draft, it validates the selected assets/origins under lock and performs the initial transition. For an already transferred voucher, it reserves a new send-only attempt without moving assets or changing `fecha_traslado`. The function calls the provider only for the active attempt. When Apps Script returns JSON with `success: true`, it completes the initial transfer in one database transaction for a draft, or marks only the resend attempt as sent for a transferred voucher. A false/invalid provider result marks the attempt failed and leaves the voucher state unchanged.

The confirmation endpoint will accept only the matching active attempt. Retried browser requests with the same key return the established outcome; concurrent/different attempts are rejected. A new idempotency key on a transferred voucher is an explicit resend, recorded independently from the original delivery. This preserves the rule that a failed request records no transfer and prevents duplicate transfers while allowing intentional email resends. The existing manual `inventario_confirmar_vale` UI path will be replaced or restricted so it cannot bypass delivery.

### Institutional email content

The Edge Function creates inline-styled HTML suitable for email clients, references an allowed/public institutional logo URL, states the vale correlation, origin/destination and description/observations, lists each asset in a table, greets the destination collaborator, and includes the required original-document instruction. It sets an institutional sender name and optional configured reply-to if a server secret exists. It considers `success === true` in the JSON body authoritative because the provider documentation says its HTTP status is not authoritative.

## Risks / Trade-offs

- [Apps Script accepts the mail but the database completion fails] → retain a delivery-attempt record and idempotency key; the function reconciles the known successful attempt without sending a second message, and reports a recoverable status for support.
- [PDF data makes requests too large] → enforce a conservative PDF size limit before invocation and provide a clear error; the implementation will validate it against the provider's permitted attachment size.
- [A contact has no usable email] → leave it unselected, require a valid typed recipient, and do not allow dispatch with an empty `to` list.
- [Email HTML or logo is rendered differently by clients] → use table-based markup and inline styles, with the public CDAG logo as a non-critical visual enhancement.
- [A user changes a draft while the dialog is open] → re-read and lock the voucher at dispatch time; reject stale attempts and ask the user to reopen the dialog.

## Migration Plan

1. Deploy the database migration for delivery attempts/reservation and the protected confirmation operation, retaining the existing voucher records.
2. Configure `GOOGLE_APPS_SCRIPT_URL`, `GOOGLE_APPS_SCRIPT_API_KEY`, and, if applicable, sender/reply-to secrets in the Supabase project; do not commit their values.
3. Deploy the Edge Function and verify it with a non-production voucher and mailbox.
4. Deploy the frontend dialog, PDF generation and query invalidation; remove the manual date prompt from the confirmation action.
5. Monitor function and provider responses during rollout. Roll back the frontend action and function first if necessary; preserve migration data and do not undo a completed transfer automatically.

## Open Questions

- Which institutional mailbox/name and reply-to address should be configured for the Google Apps Script sender? This is intentionally deployment configuration and does not alter the feature behavior.
