# Unified commercial model

> Moved here on 2026-12-04 from `lumina-w/engineering-standards` (`docs/internal-product-integration/`): commercial definitions and indicator formulas are internal business documentation. References to `standard.md`, `data-governance.md` and other ADRs point to that directory of `engineering-standards`.

Normative part of LW-STD-IPI 1.2.0 (standard section 6.1 and section 11).
Decision: ADR-014. It defines what each commercial term means across every
Lúmina W product and how Lúmina OS computes each indicator. Products provide
facts; Lúmina OS computes everything in this document (IPI-LOS-05) and stores
each value with the version of the definition used.

Every definition below is version 1. Changing one is a MINOR of the standard
and a new metric version in Lúmina OS; stored values are never recomputed in
place.

## 1. Entities

| Term | Definition | Source |
|---|---|---|
| User | A person with a login identity in a product. | product, `activity_daily` counts |
| Registered user | A user not deleted at the observation time. | `activity_daily.registered_users` |
| Active user (W days) | A registered user with at least one qualifying action in the last W days (W = 1, 7, 30). Each product documents its qualifying actions; a login alone does not qualify when a better signal exists. | `activity_daily.active_users_*` |
| Inactive user | A registered user who is not active in the 30-day window. | registered minus `active_users_30d` |
| Account | The unit that holds a subscription and would be invoiced: `organization` or `individual`. | `Account` |
| Organization | An `organization` account grouping one or more users. | `Account.account_type`, `members_count` |
| Customer | An account. Members of one organization are one customer, never several. A product whose account is the user (B2C) counts one customer per user. | `Account` |

## 2. Subscription and payment states

| Term | Definition | Contract value |
|---|---|---|
| Trial subscription | In a free evaluation period. | `trialing` |
| Active subscription | Paid and current, or current with a payment overdue. | `active`, `past_due` |
| Canceled subscription | Ended by the customer or the product before natural expiry, or scheduled to end (`cancel_at_period_end = true` stays `active` until the period ends). | `canceled` |
| Expired subscription | Reached the end of its period without renewal or payment. | `expired` |
| Free subscription | On a plan with `is_paid = false`. | `free` |
| Successful payment | Money collected. Counted net of `refunded_amount_minor`. | `succeeded`, `partially_refunded` |
| Failed payment | A collection attempt that did not succeed. Never revenue. | `failed` |
| Refunded payment | Money returned in full. | `refunded` |

## 3. Customer states

| Term | Definition |
|---|---|
| Trial customer | An account whose current subscription is `trialing`. |
| Paying customer | An account with a subscription in `active` or `past_due`, on a plan with `is_paid = true`, `billing_source` `provider` or `manual`, and at least one successful payment. |
| Licensed customer | An account entitled to a paid plan through `billing_source = license`. A customer, never a paying customer, excluded from every revenue metric. |
| Free customer | An account on a `free` subscription or without a subscription. |
| Churned customer | A former paying customer whose subscription reached `canceled` or `expired` and did not return to `active` within the observed period. The churn date is the date the subscription stopped being `active` or `past_due`. |
| Reactivated customer | A churned customer whose subscription returns to `active`. The producer emits `subscription.reactivated`. |
| Deleted account | An account erased by request or retention. Only a pseudonymous tombstone remains; its past payments keep counting in revenue. |

## 4. Normalization rules

| Rule | Requirement |
|---|---|
| CM-01 | Each product maps its internal states to section 2 in its own docs and emits the matching event of standard 6.4. A state that fits none is a contract change (MAJOR). |
| CM-02 | Monthly-normalized price of a subscription: `price.amount_minor / (interval_count x M)` where M is 1 for `month`, 12 for `year`, 12/365 for `day`. |
| CM-03 | Discounts are reflected only through the subscription `price`. The contract has no coupon or discount object; one-off discounts that do not change `price` are visible only in revenue. |
| CM-04 | Currency: values are stored in their original currency and converted to COP at the TRM of Banco de la República of the relevant date (measurement date for MRR, `paid_at` date for revenue). A date without a TRM uses the last published one (ADR-009). |
| CM-05 | Refunds reduce revenue on the refund's date, never MRR. |
| CM-06 | `past_due` stays in MRR until the subscription becomes `canceled` or `expired`. |
| CM-07 | Indicators that need history are valid only from the product's outbox go-live date; dashboards show that date and no value before it (standard 11). |
| CM-08 | Consolidated indicators across products are the sum of per-product values in COP; customer counts are never summed across products as unique people. |

## 5. Indicators

| Indicator | Formula (version 1) | Facts used |
|---|---|---|
| MRR | Sum, over paying customers, of the monthly-normalized price (CM-02) of each subscription in `active` or `past_due`, in COP (CM-04). Excludes `trialing`, `free`, licensed, `canceled`, `expired`. | subscriptions, plans |
| ARR | MRR x 12. | MRR |
| New MRR | MRR of customers that became paying in the period for the first time. | events |
| Expansion and contraction MRR | Increase or decrease of MRR of customers paying at both ends of the period. | events |
| Churned MRR | MRR at period start of customers that churned in the period. | events |
| Reactivation MRR | MRR of reactivated customers in the period. | events |
| Net new MRR | New + expansion + reactivation - contraction - churned. | the above |
| Customer churn rate | Paying customers at period start that churned in the period / paying customers at period start. | events |
| Gross MRR churn rate | (Churned + contraction MRR) / MRR at period start. | events |
| Net revenue retention | (MRR at start + expansion + reactivation - contraction - churned) / MRR at start, over customers paying at start. | events |
| Cohort retention | Share of a monthly cohort (month of first successful payment) still paying N months later. | events, payments |
| Trial conversion | Trials started in the period that became paying within 30 days after `trial_end` / trials started. | events |
| Signup conversion | Accounts created in the period that became paying within 90 days / accounts created. | accounts, events |
| Revenue | Sum of successful payment amounts minus refunds, by date, in original currency and in COP (CM-04, CM-05). | payments |
| Growth | Month-over-month relative change of MRR, paying customers and registered users. | the above |
| DAU, WAU, MAU | `active_users_1d`, `active_users_7d`, `active_users_30d` of the day. | `activity_daily` |
| Stickiness | DAU / MAU. | `activity_daily` |
| Feature adoption | Users of a feature in 30 days / `active_users_30d`. | `activity_daily.features` |
| Active accounts | `active_accounts_30d`. | `activity_daily` |

## 6. Limitations (no invented data)

| Limitation | Consequence |
|---|---|
| No product has history before its outbox go-live. | Churn, retention, cohorts and conversion start at go-live. |
| Mikairo has no billing. | Only user, account and activity indicators. |
| OKRoot keeps no local payments until it implements IPI-DATA-09 and IPI-DATA-11. | No OKRoot revenue or MRR until then. |
| TerraCore payments carry no currency until IPI-DATA-09 ships (COP by convention). | Revenue is reported in COP only. |
| Price catalogues disagree with landings in TerraCore and OKRoot (decision DR-14). | MRR is reliable only after each product's backend becomes the single source of prices. |
| The contract has no discount, tax or invoice object. | Revenue is gross of taxes as charged; discounts are visible only through price. |
| Acquisition (UTM) exists only where IPI-DATA-12 is implemented. | No channel attribution elsewhere. |
