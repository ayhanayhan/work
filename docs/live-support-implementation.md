# Help Center and live support

The merchant support sheet reads published categories and articles from the Help Center CMS. Categories can have one optional parent. Existing categories without a parent remain top-level. The former live support category editor redirects to the Help Center CMS.

The sheet displays the selected article and passes its title into a new support conversation. The configured agent team can claim queued chats in Master. When chat is closed, merchants can leave a message if enabled. The public phone number is shown according to the configured schedule. Standard support tickets are available from the same sheet.

Conversations use reserved SupportTicket categories and existing message records. Merchant access is scoped to the tenant and originating user. Agent replies and closes require assignment. The selected article answer is the published CMS content.

The GitHub branch has the reduced API schema. Validate these source changes against the production API workspace, and build and smoke-test the API, Admin and Master before rollout.
