import { wireRail } from './navigation.js';
/* ==========================================================================
   Zumah, admin console
   Separate application surface on the same datastore. Role-guarded to admin;
   every action writes through the store and appends an audit entry.
   ========================================================================== */

import { esc, money, formatDate, timeAgo, number, truncate } from './util.js';
import { fromHtml, icon, toast, openModal, closeModal } from './components.js';
import { get, update, reset, exportJson, importJson } from './store.js';
import { currentUser, requireRole, audit } from './auth.js';
import { restrictedView } from './views-auth.js';
import { navigate } from './router.js';
import {
  statCard,
  statusChip,
  dashTable,
  download,
} from './views-account.js';
import { setListingStatus, recalculateRating } from './account-data.js';
import { ADMIN_SCHEMA } from './seed-extra.js';
import { imageFor } from './artwork.js';

export const MODULES = [
  { key: 'overview', label: 'Overview', icon: 'fa-gauge-high' },
  { key: 'listings', label: 'Listings', icon: 'fa-rectangle-list' },
  { key: 'reviews', label: 'Reviews', icon: 'fa-star-half-stroke' },
  { key: 'reports', label: 'Reports', icon: 'fa-flag' },
  { key: 'claims', label: 'Claims', icon: 'fa-hand' },
  { key: 'verification', label: 'Verification', icon: 'fa-certificate' },
  { key: 'categories', label: 'Categories', icon: 'fa-sitemap' },
  { key: 'locations', label: 'Locations', icon: 'fa-map-pin' },
  { key: 'users', label: 'Users', icon: 'fa-users' },
  { key: 'media', label: 'Media', icon: 'fa-images' },
  { key: 'inbox', label: 'Enquiries', icon: 'fa-inbox' },
  { key: 'monetization', label: 'Monetization', icon: 'fa-sack-dollar' },
  { key: 'settings', label: 'Settings', icon: 'fa-sliders' },
  { key: 'content', label: 'Content', icon: 'fa-pen-ruler' },
  { key: 'analytics', label: 'Reports & audit', icon: 'fa-chart-line' },
  { key: 'tools', label: 'Tools', icon: 'fa-screwdriver-wrench' },
];

/** Wrap a store write with audit + toast so no mutation is silent. */
function mutate(fn, action, target, targetId, detail, successMsg) {
  const result = update(fn);
  if (result.ok) {
    audit(action, target, targetId, detail);
    if (successMsg) toast(successMsg, 'success');
  }
  return result;
}

function adminHead(title, lead, extra = '') {
  return `<header class="dash__head">
    <div>
      <h1>${esc(title)}</h1>
      <p class="page__lead">${esc(lead)}</p>
    </div>
    ${extra}
  </header>`;
}

function badgePending() {
  const db = get();
  const n =
    db.listings.filter((item) => item.status === 'pending').length +
    db.reviews.filter((item) => item.status === 'pending').length +
    db.reports.filter((item) => item.status === 'open').length +
    db.claims.filter((item) => item.status === 'pending').length +
    db.verificationRequests.filter((item) => item.status === 'pending').length;
  return n;
}

export function adminView(context) {
  const guardResult = requireRole(['admin']);
  if (!guardResult.ok) {
    return restrictedView({
      reason: guardResult.reason,
      user: guardResult.user,
      needs: 'the admin console',
    });
  }
  const requested = context.params.tab || 'overview';
  if (!MODULES.some((item) => item.key === requested)) {
    return restrictedView({ reason: 'unknown', user: guardResult.user, needs: requested });
  }

  const node = fromHtml(`
    <div class="dash admin">
      <aside class="dash__side">
        <div class="dash__who">
          <p class="dash__eyebrow">Directory admin</p>
          <p class="dash__name">${esc(guardResult.user.name)}</p>
          <p class="dash__role">admin console</p>
          <p class="dash__role">${badgePending()} awaiting review</p>
        </div>
        <nav class="dash__nav" aria-label="Admin modules">
          ${MODULES.map(
            (item) => `<a href="#/admin/${item.key}" ${
              item.key === requested ? 'aria-current="page"' : ''
            }>${icon(item.icon)}<span>${esc(item.label)}</span></a>`
          ).join('')}
        </nav>
        <a class="btn btn--ghost btn--sm" href="#/account">${icon(
          'fa-arrow-left'
        )} View my account</a>
      </aside>
      <div class="dash__main" id="admin-main"></div>
    </div>
  `);

  wireRail(node);
  const main = node.querySelector('#admin-main');
  const view = {
    overview: overviewTab,
    listings: listingsTab,
    reviews: reviewsTab,
    reports: reportsTab,
    claims: claimsTab,
    verification: verificationTab,
    categories: categoriesTab,
    locations: locationsTab,
    users: usersTab,
    media: mediaTab,
    inbox: inboxTab,
    monetization: monetizationTab,
    settings: settingsTab,
    content: contentTab,
    analytics: analyticsTab,
    tools: toolsTab,
  }[requested];

  const rendered = view();
  main.append(rendered instanceof Node ? rendered : fromHtml(String(rendered)));
  return node;
}

/* --- Overview -------------------------------------------------------------- */

function overviewTab() {
  const db = get();
  const byStatus = (status) => db.listings.filter((item) => item.status === status).length;
  const revenue = db.orders
    .filter((row) => row.status === 'paid')
    .reduce((sum, row) => sum + row.amount, 0);
  const pending = db.listings.filter((item) => item.status === 'pending');
  const openReports = db.reports.filter((item) => item.status === 'open').length;
  const recent = db.auditLog.slice(0, 8);

  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Overview', 'Review submissions and monitor directory activity.')}
      <div class="stat-grid">
        ${statCard('Published', byStatus('published'), `${byStatus('pending')} pending`, '#/admin/listings?status=published')}
        ${statCard('Pending review', byStatus('pending'), 'moderation queue', '#/admin/listings?status=pending')}
        ${statCard('Users', db.users.length, `${db.providers.length} providers`, '#/admin/users')}
        ${statCard('Enquiries', db.enquiries.length, `${db.enquiries.filter((row) => row.status === 'new').length} new`, '#/admin/inbox')}
        ${statCard('Open reports', openReports, 'listings + reviews', '#/admin/reports')}
        ${statCard('Revenue (mock)', money(revenue, 'GHS'), 'simulated orders only', '#/admin/monetization')}
      </div>
      <section class="card">
        <div class="card__head">
          <h2>Moderation queue</h2>
          <a class="linklike" href="#/admin/listings?status=pending">Review all</a>
        </div>
        ${
          pending.length
            ? dashTable(
                ['Listing', 'Provider', 'Submitted', 'Actions'],
                pending.slice(0, 6).map(
                  (item) => `<tr>
                    <td><a href="#/listing/${esc(item.slug)}">${esc(item.title)}</a></td>
                    <td>${esc(item.providerName)}</td>
                    <td>${esc(formatDate(item.createdAt))}</td>
                    <td class="cluster">
                      <button class="btn btn--primary btn--sm" type="button" data-approve="${esc(
                        item.id
                      )}">Approve</button>
                      <button class="btn btn--ghost btn--sm" type="button" data-reject="${esc(
                        item.id
                      )}">Reject</button>
                    </td>
                  </tr>`
                ),
                'Nothing awaiting review.'
              )
            : '<p class="table-empty">Nothing awaiting review.</p>'
        }
      </section>
      <section class="card">
        <div class="card__head"><h2>Recent activity</h2><a class="linklike" href="#/admin/analytics">Audit log</a></div>
        ${dashTable(
          ['When', 'Actor', 'Action', 'Detail'],
          recent.map(
            (row) => `<tr>
              <td>${esc(timeAgo(row.createdAt))}</td>
              <td>${esc(row.actorName)}</td>
              <td><code>${esc(row.action)}</code></td>
              <td>${esc(truncate(row.detail, 70))}</td>
            </tr>`
          ),
          'No activity yet.'
        )}
      </section>
    </div>
  `);

  node.querySelectorAll('[data-approve]').forEach((button) => {
    button.addEventListener('click', () => {
      setListingStatus(button.dataset.approve, 'published');
      toast('Listing published', 'success');
      navigate('#/admin');
    });
  });
  node.querySelectorAll('[data-reject]').forEach((button) => {
    button.addEventListener('click', () => {
      openModal({
        title: 'Reject listing',
        body: `<p class="muted">The reason is sent to the provider and shown on their dashboard.</p>
          <label class="field"><span>Reason</span>
          <textarea class="input" id="reject-reason" rows="3" maxlength="300"></textarea></label>`,
        actions: [
          { label: 'Cancel' },
          {
            label: 'Reject',
            tone: 'primary',
            onClick: () => {
              const reason = document.getElementById('reject-reason').value || 'No reason given';
              setListingStatus(button.dataset.reject, 'rejected', reason);
              toast('Listing rejected', 'info');
              navigate('#/admin');
            },
          },
        ],
      });
    });
  });

  return node;
}

/* --- Listings -------------------------------------------------------------- */

function listingsTab() {
  const db = get();
  const query = new URLSearchParams((location.hash.split('?')[1] || ''));
  const statusFilter = query.get('status') || 'all';
  const rows =
    statusFilter === 'all' ? db.listings : db.listings.filter((item) => item.status === statusFilter);
  const counts = ['all', 'published', 'pending', 'draft', 'expired', 'archived', 'rejected']
    .map((key) => {
      const count =
        key === 'all' ? db.listings.length : db.listings.filter((item) => item.status === key).length;
      return `<a class="chip${key === statusFilter ? ' is-active' : ''}" href="#/admin/listings${
        key === 'all' ? '' : `?status=${key}`
      }">${esc(key)} <span>${count}</span></a>`;
    })
    .join('');

  const node = fromHtml(`
    <div class="stack">
      ${adminHead(
        'Listings',
        'Moderate, feature, expire and re-own listings. Deletion is soft (archive) by default.'
      )}
      <div class="chip-row">${counts}</div>
      ${dashTable(
        ['Listing', 'Provider', 'Status', 'Price', 'Actions'],
        rows.map(
          (item) => `<tr>
            <td>
              <a href="#/listing/${esc(item.slug)}">${esc(item.title)}</a>
              ${item.featured ? '<span class="badge badge--featured">Featured</span>' : ''}
            </td>
            <td>${esc(item.providerName)}</td>
            <td>${statusChip(item.status)}${
              item.rejectionReason
                ? `<p class="muted">${esc(truncate(item.rejectionReason, 60))}</p>`
                : ''
            }</td>
            <td>${esc(item.priceType === 'quote' ? 'Quote' : money(item.price, item.currency))}</td>
            <td class="cluster">
              ${
                item.status === 'pending'
                  ? `<button class="btn btn--primary btn--sm" type="button" data-approve="${esc(
                      item.id
                    )}">Approve</button>`
                  : ''
              }
              ${
                item.status !== 'rejected' && item.status !== 'archived'
                  ? `<button class="btn btn--ghost btn--sm" type="button" data-reject="${esc(
                      item.id
                    )}">Reject</button>`
                  : ''
              }
              <button class="btn btn--ghost btn--sm" type="button" data-feature="${esc(
                item.id
              )}">${item.featured ? 'Unfeature' : 'Feature'}</button>
              <button class="btn btn--ghost btn--sm" type="button" data-archive="${esc(
                item.id
              )}">${item.status === 'archived' ? 'Restore' : 'Archive'}</button>
            </td>
          </tr>`
        ),
        `No listings with status "${statusFilter}".`
      )}
    </div>
  `);

  node.querySelectorAll('[data-approve]').forEach((button) => {
    button.addEventListener('click', () => {
      setListingStatus(button.dataset.approve, 'published');
      navigate('#/admin/listings');
    });
  });
  node.querySelectorAll('[data-reject]').forEach((button) => {
    button.addEventListener('click', () => {
      openModal({
        title: 'Reject listing',
        body: `<label class="field"><span>Reason</span>
          <textarea class="input" id="reject-reason" rows="3" maxlength="300"></textarea></label>`,
        actions: [
          { label: 'Cancel' },
          {
            label: 'Reject',
            tone: 'primary',
            onClick: () => {
              const reason = document.getElementById('reject-reason').value || 'No reason given';
              setListingStatus(button.dataset.reject, 'rejected', reason);
              navigate('#/admin/listings');
            },
          },
        ],
      });
    });
  });
  node.querySelectorAll('[data-feature]').forEach((button) => {
    button.addEventListener('click', () => {
      const listing = db.listings.find((item) => item.id === button.dataset.feature);
      const nowFeatured = !listing.featured;
      mutate(
        (draft) => {
          const row = draft.listings.find((item) => item.id === listing.id);
          row.featured = nowFeatured;
          row.featuredUntil = nowFeatured
            ? new Date(Date.now() + 30 * 86400000).toISOString()
            : null;
          return draft;
        },
        'listing.featured',
        'listing',
        listing.id,
        `${listing.title} ${nowFeatured ? 'featured' : 'unfeatured'}`,
        `${nowFeatured ? 'Featured' : 'Unfeatured'} ${listing.title}`
      );
      navigate('#/admin/listings');
    });
  });
  node.querySelectorAll('[data-archive]').forEach((button) => {
    button.addEventListener('click', () => {
      const listing = db.listings.find((item) => item.id === button.dataset.archive);
      setListingStatus(listing.id, listing.status === 'archived' ? 'published' : 'archived');
      navigate('#/admin/listings');
    });
  });

  return node;
}

/* --- Reviews -------------------------------------------------------------- */

function reviewsTab() {
  const db = get();
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Reviews', 'Publish, hold or remove reviews. Published reviews drive the listing score.')}
      ${dashTable(
        ['Listing', 'Author', 'Rating', 'Status', 'Actions'],
        db.reviews
          .slice()
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
          .map(
            (review) => `<tr>
              <td>${esc((db.listings.find((l) => l.id === review.listingId) || {}).title || '–')}</td>
              <td>${esc(review.authorName)}</td>
              <td>${esc(String(review.rating))}/5</td>
              <td>${statusChip(review.status)}</td>
              <td class="cluster">
                ${
                  review.status !== 'published'
                    ? `<button class="btn btn--primary btn--sm" type="button" data-pub="${esc(
                        review.id
                      )}">Publish</button>`
                    : ''
                }
                ${
                  review.status !== 'removed'
                    ? `<button class="btn btn--ghost btn--sm" type="button" data-rem="${esc(
                        review.id
                      )}">Remove</button>`
                    : ''
                }
                <button class="btn btn--ghost btn--sm" type="button" data-reply="${esc(
                  review.id
                )}">Reply</button>
              </td>
            </tr>`
          ),
        'No reviews yet.'
      )}
    </div>
  `);

  node.querySelectorAll('[data-pub]').forEach((button) => {
    button.addEventListener('click', () => {
      mutate(
        (draft) => {
          draft.reviews.find((item) => item.id === button.dataset.pub).status = 'published';
          return draft;
        },
        'review.published',
        'review',
        button.dataset.pub,
        'Published'
      );
      recalculateRating(db.reviews.find((item) => item.id === button.dataset.pub).listingId);
      navigate('#/admin/reviews');
    });
  });
  node.querySelectorAll('[data-rem]').forEach((button) => {
    button.addEventListener('click', () => {
      mutate(
        (draft) => {
          draft.reviews.find((item) => item.id === button.dataset.rem).status = 'removed';
          return draft;
        },
        'review.removed',
        'review',
        button.dataset.rem,
        'Removed by moderator'
      );
      recalculateRating(db.reviews.find((item) => item.id === button.dataset.rem).listingId);
      navigate('#/admin/reviews');
    });
  });
  node.querySelectorAll('[data-reply]').forEach((button) => {
    button.addEventListener('click', () => {
      openModal({
        title: 'Reply as the provider',
        body: `<textarea class="input" id="reply-body" rows="3" maxlength="400"></textarea>`,
        actions: [
          { label: 'Cancel' },
          {
            label: 'Post reply',
            tone: 'primary',
            onClick: () => {
              mutate(
                (draft) => {
                  const row = draft.reviews.find((item) => item.id === button.dataset.reply);
                  row.reply = document.getElementById('reply-body').value;
                  row.repliedAt = new Date().toISOString();
                  return draft;
                },
                'review.replied',
                'review',
                button.dataset.reply,
                'Reply posted'
              );
              navigate('#/admin/reviews');
            },
          },
        ],
      });
    });
  });

  return node;
}

function reportsTab() {
  const db = get();
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Reports', 'Moderator decisions on listing and review reports.')}
      ${dashTable(
        ['Target', 'Reason', 'Note', 'Status', 'Actions'],
        db.reports
          .slice()
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
          .map(
            (report) => `<tr>
              <td>${esc(report.listingTitle || report.listingId || 'Listing')}</td>
              <td>${esc(report.reason || '–')}</td>
              <td>${esc(report.note || '–')}</td>
              <td>${statusChip(report.status)}</td>
              <td class="cluster">
                ${
                  report.status === 'open'
                    ? `<button class="btn btn--primary btn--sm" type="button" data-resolve="${esc(
                        report.id
                      )}">Resolve</button>
                       <button class="btn btn--ghost btn--sm" type="button" data-dismiss="${esc(
                         report.id
                       )}">Dismiss</button>`
                    : ''
                }
              </td>
            </tr>`
          ),
        'No reports.'
      )}
    </div>
  `);
  node.querySelectorAll('[data-resolve]').forEach((button) => {
    button.addEventListener('click', () => {
      mutate(
        (draft) => {
          const row = draft.reports.find((item) => item.id === button.dataset.resolve);
          row.status = 'resolved';
          row.resolvedAt = new Date().toISOString();
          return draft;
        },
        'report.resolved',
        'report',
        button.dataset.resolve,
        'Resolved'
      );
      navigate('#/admin/reports');
    });
  });
  node.querySelectorAll('[data-dismiss]').forEach((button) => {
    button.addEventListener('click', () => {
      mutate(
        (draft) => {
          const row = draft.reports.find((item) => item.id === button.dataset.dismiss);
          row.status = 'dismissed';
          row.resolvedAt = new Date().toISOString();
          return draft;
        },
        'report.dismissed',
        'report',
        button.dataset.dismiss,
        'Dismissed'
      );
      navigate('#/admin/reports');
    });
  });
  return node;
}

function claimsTab() {
  const db = get();
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Claims', 'Ownership transfers only after approval.')}
      ${dashTable(
        ['Listing', 'Claimant', 'Evidence', 'Status', 'Actions'],
        db.claims
          .slice()
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
          .map(
            (claim) => `<tr>
              <td>${esc((db.listings.find((l) => l.id === claim.listingId) || {}).title || '–')}</td>
              <td>${esc(claim.claimantName)}<p class="muted">${esc(claim.relationship)}</p></td>
              <td>${esc(claim.evidence || '–')}</td>
              <td>${statusChip(claim.status)}${claim.reason ? `<p class="muted">${esc(claim.reason)}</p>` : ''}</td>
              <td class="cluster">
                ${
                  claim.status === 'pending'
                    ? `<button class="btn btn--primary btn--sm" type="button" data-approve="${esc(
                        claim.id
                      )}">Approve</button>
                       <button class="btn btn--ghost btn--sm" type="button" data-reject="${esc(
                         claim.id
                       )}">Reject</button>`
                    : ''
                }
              </td>
            </tr>`
          ),
        'No claims.'
      )}
    </div>
  `);
  const decide = (id, decision) => {
    const claim = db.claims.find((item) => item.id === id);
    mutate(
      (draft) => {
        const row = draft.claims.find((item) => item.id === id);
        row.status = decision === 'approve' ? 'approved' : 'rejected';
        row.decidedAt = new Date().toISOString();
        if (decision === 'approve') {
          const owner = draft.users.find((item) => item.id === row.claimantUserId);
          if (owner && owner.providerId) {
            const listing = draft.listings.find((item) => item.id === row.listingId);
            if (listing) {
              listing.providerId = owner.providerId;
              listing.providerName = owner.name;
              listing.ownerUserId = owner.id;
            }
          }
        }
        return draft;
      },
      `claim.${decision === 'approve' ? 'approved' : 'rejected'}`,
      'claim',
      id,
      decision === 'approve' ? 'Ownership transferred' : 'Rejected'
    );
    navigate('#/admin/claims');
  };
  node.querySelectorAll('[data-approve]').forEach((button) => {
    button.addEventListener('click', () => decide(button.dataset.approve, 'approve'));
  });
  node.querySelectorAll('[data-reject]').forEach((button) => {
    button.addEventListener('click', () => decide(button.dataset.reject, 'reject'));
  });
  return node;
}

function verificationTab() {
  const db = get();
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Verification', 'Approval flips the public verified badge. Never purchasable.')}
      ${dashTable(
        ['Provider', 'Kind', 'Documents', 'Status', 'Actions'],
        db.verificationRequests
          .slice()
          .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1))
          .map(
            (row) => `<tr>
              <td>${esc((db.providers.find((p) => p.id === row.providerId) || {}).name || '–')}</td>
              <td>${esc(row.kind)}</td>
              <td>${esc((row.documents || []).join(', '))}</td>
              <td>${statusChip(row.status)}${row.reason ? `<p class="muted">${esc(row.reason)}</p>` : ''}</td>
              <td class="cluster">
                ${
                  row.status === 'pending'
                    ? `<button class="btn btn--primary btn--sm" type="button" data-approve="${esc(
                        row.id
                      )}">Approve</button>
                       <button class="btn btn--ghost btn--sm" type="button" data-reject="${esc(
                         row.id
                       )}">Reject</button>`
                    : ''
                }
              </td>
            </tr>`
          ),
        'No verification requests.'
      )}
    </div>
  `);
  const decide = (id, decision) => {
    const row = db.verificationRequests.find((item) => item.id === id);
    mutate(
      (draft) => {
        const target = draft.verificationRequests.find((item) => item.id === id);
        target.status = decision === 'approve' ? 'approved' : 'rejected';
        target.decidedAt = new Date().toISOString();
        if (decision === 'approve') {
          const provider = draft.providers.find((item) => item.id === target.providerId);
          if (provider) provider.verified = true;
        }
        return draft;
      },
      `verification.${decision === 'approve' ? 'approved' : 'rejected'}`,
      'provider',
      row.providerId,
      decision === 'approve' ? 'Badge granted' : 'Rejected'
    );
    navigate('#/admin/verification');
  };
  node.querySelectorAll('[data-approve]').forEach((button) => {
    button.addEventListener('click', () => decide(button.dataset.approve, 'approve'));
  });
  node.querySelectorAll('[data-reject]').forEach((button) => {
    button.addEventListener('click', () => decide(button.dataset.reject, 'reject'));
  });
  return node;
}

/* --- Categories ------------------------------------------------------------ */

function categoriesTab() {
  const db = get();
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Categories', 'Create categories and the custom fields that drive the wizard and filters.')}
      <section class="card">
        <div class="card__head"><h2>Categories</h2></div>
        ${dashTable(
          ['Name', 'Slug', 'Listings', 'Subcategories'],
          db.categories.map(
            (category) => `<tr>
              <td>${esc(category.name)}</td>
              <td><code>${esc(category.slug)}</code></td>
              <td>${category.listingCount}</td>
              <td>${(category.subcategories || []).map((sub) => esc(sub.name)).join(', ') || '–'}</td>
            </tr>`
          ),
          'No categories.'
        )}
        <form class="form" data-add-category style="margin-top:var(--s-4)">
          <div class="form-grid">
            <label class="field"><span>Name</span><input class="input" name="name" required maxlength="40"></label>
            <label class="field"><span>Icon (FA class)</span><input class="input" name="icon" value="fa-tag"></label>
          </div>
          <div class="form__actions"><button class="btn btn--primary btn--sm" type="submit">Add category</button></div>
        </form>
      </section>
      <section class="card">
        <div class="card__head"><h2>Custom fields</h2></div>
        ${dashTable(
          ['Label', 'Key', 'Type', 'Category', 'Filterable'],
          db.fieldDefs.map(
            (field) => `<tr>
              <td>${esc(field.label)}</td>
              <td><code>${esc(field.key)}</code></td>
              <td>${esc(field.type)}</td>
              <td>${esc(field.categorySlug)}</td>
              <td>${field.filterable ? 'Yes' : 'No'}</td>
            </tr>`
          ),
          'No custom fields.'
        )}
        <form class="form" data-add-field style="margin-top:var(--s-4)">
          <div class="form-grid">
            <label class="field"><span>Label</span><input class="input" name="label" required maxlength="40"></label>
            <label class="field"><span>Key</span><input class="input" name="key" required maxlength="30" placeholder="emergencyCallout"></label>
            <label class="field"><span>Type</span>
              <select class="input" name="type">
                <option value="text">Text</option>
                <option value="textarea">Textarea</option>
                <option value="number">Number</option>
                <option value="select">Select</option>
                <option value="checkbox">Checkbox</option>
              </select></label>
            <label class="field"><span>Category</span>
              <select class="input" name="categorySlug">
                <option value="*">All categories</option>
                ${db.categories.map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}</option>`).join('')}
              </select></label>
          </div>
          <label class="checkline"><input type="checkbox" name="filterable"><span>Show as a search filter</span></label>
          <div class="form__actions"><button class="btn btn--primary btn--sm" type="submit">Add field</button></div>
        </form>
      </section>
    </div>
  `);

  node.querySelector('[data-add-category]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = form.name.value.trim();
    if (!name) return;
    mutate(
      (draft) => {
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        draft.categories.push({
          id: `cat_${Date.now().toString(36)}`,
          name,
          slug,
          icon: form.icon.value || 'fa-tag',
          listingCount: 0,
          providerCount: 0,
          subcategories: [],
        });
        return draft;
      },
      'category.created',
      'category',
      name,
      'Created',
      'Category added'
    );
    navigate('#/admin/categories');
  });

  node.querySelector('[data-add-field]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const label = form.label.value.trim();
    const key = form.key.value.trim();
    if (!label || !key) return;
    mutate(
      (draft) => {
        draft.fieldDefs.push({
          id: `field_${Date.now().toString(36)}`,
          key,
          label,
          type: form.type.value,
          categorySlug: form.categorySlug.value,
          required: false,
          filterable: form.filterable.checked,
          order: draft.fieldDefs.length + 1,
          options: form.type.value === 'select' ? ['Option A', 'Option B'] : undefined,
        });
        return draft;
      },
      'field.created',
      'field',
      key,
      'Created',
      'Custom field added'
    );
    navigate('#/admin/categories');
  });

  return node;
}

/* --- Locations ------------------------------------------------------------- */

function locationsTab() {
  const db = get();
  const regions = db.locations.filter((item) => item.type === 'region');
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Locations', 'Regions hold areas. Filter counts and area links read from these records.')}
      <section class="card">
        <div class="card__head"><h2>Regions &amp; areas</h2><span class="badge badge--muted">${db.locations.length}</span></div>
        ${dashTable(
          ['Location', 'Type', 'Listings'],
          db.locations.map(
            (location) => `<tr>
              <td>${esc(location.name)}</td>
              <td>${esc(location.type)}</td>
              <td>${location.total || 0}</td>
            </tr>`
          ),
          'No locations.'
        )}
      </section>
      <form class="card form" data-add-area>
        <h2>Add an area</h2>
        <div class="form-grid">
          <label class="field"><span>Name</span><input class="input" name="name" required maxlength="40"></label>
          <label class="field"><span>Region</span>
            <select class="input" name="region">
              ${regions.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}
            </select></label>
        </div>
        <div class="form__actions"><button class="btn btn--primary btn--sm" type="submit">Add area</button></div>
      </form>
    </div>
  `);
  node.querySelector('[data-add-area]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = form.name.value.trim();
    if (!name) return;
    mutate(
      (draft) => {
        draft.locations.push({
          id: `loc_${Date.now().toString(36)}`,
          name,
          slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          type: 'area',
          parentId: form.region.value,
          regionId: form.region.value,
          total: 0,
        });
        return draft;
      },
      'location.created',
      'location',
      name,
      'Created',
      'Area added'
    );
    navigate('#/admin/locations');
  });
  return node;
}

/* --- Users ---------------------------------------------------------------- */

function usersTab() {
  const db = get();
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Users', 'Role and status changes. Prevent deleting the last admin by not offering it here.')}
      ${dashTable(
        ['Name', 'Email', 'Role', 'Status', 'Actions'],
        db.users.map(
          (user) => `<tr>
            <td>${esc(user.name)}</td>
            <td>${esc(user.email)}</td>
            <td>
              <select class="input" data-role="${esc(user.id)}">
                ${['customer', 'provider', 'admin']
                  .map(
                    (role) =>
                      `<option value="${role}"${user.role === role ? ' selected' : ''}>${role}</option>`
                  )
                  .join('')}
              </select>
            </td>
            <td>${statusChip(user.status)}</td>
            <td class="cluster">
              <button class="btn btn--ghost btn--sm" type="button" data-suspend="${esc(
                user.id
              )}">${user.status === 'active' ? 'Suspend' : 'Reactivate'}</button>
              <button class="btn btn--ghost btn--sm" type="button" data-reset="${esc(
                user.id
              )}">Reset password</button>
            </td>
          </tr>`
        ),
        'No users.'
      )}
    </div>
  `);
  node.querySelectorAll('[data-role]').forEach((select) => {
    select.addEventListener('change', () => {
      const user = db.users.find((item) => item.id === select.dataset.role);
      mutate(
        (draft) => {
          const row = draft.users.find((item) => item.id === user.id);
          row.role = select.value;
          return draft;
        },
        'user.role_changed',
        'user',
        user.id,
        `${user.email} → ${select.value}`,
        'Role updated'
      );
      navigate('#/admin/users');
    });
  });
  node.querySelectorAll('[data-suspend]').forEach((button) => {
    button.addEventListener('click', () => {
      const user = db.users.find((item) => item.id === button.dataset.suspend);
      if (user.role === 'admin' && db.users.filter((item) => item.role === 'admin').length === 1) {
        toast('You cannot suspend the last admin account.', 'error');
        return;
      }
      mutate(
        (draft) => {
          const row = draft.users.find((item) => item.id === user.id);
          row.status = row.status === 'active' ? 'suspended' : 'active';
          return draft;
        },
        'user.status_changed',
        'user',
        user.id,
        user.status === 'active' ? 'Suspended' : 'Reactivated'
      );
      navigate('#/admin/users');
    });
  });
  node.querySelectorAll('[data-reset]').forEach((button) => {
    button.addEventListener('click', () => {
      mutate(
        (draft) => {
          draft.users.find((item) => item.id === button.dataset.reset).password = 'ZumahDemo123!';
          return draft;
        },
        'user.password_reset',
        'user',
        button.dataset.reset,
        'Password reset to the demo value'
      );
      toast('Password reset to ZumahDemo123!', 'success');
    });
  });
  return node;
}

/* --- Media, inbox ---------------------------------------------------------- */

function mediaTab() {
  const db = get();
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Media', 'Listing images across the directory. Providers only see their own media.')}
      <div class="media-grid">
        ${
          db.media.length
            ? db.media
                .map(
                  (row) => `<figure class="media-card">
                    <img src="${esc(imageFor(db.listings.find(item => item.id === row.listingId), row.seed || row.listingId))}" alt="${esc(
                      (row.alt || '').replace(/ artwork$/, '')
                    )}" loading="lazy" width="320" height="200">
                    <figcaption>
                      <strong>${esc((row.alt || '').replace(/ artwork$/, ''))}</strong>
                      <span class="muted">${esc(row.ownerId)} · ${esc(row.kind)}</span>
                    </figcaption>
                  </figure>`
                )
                .join('')
            : '<p class="table-empty">No media assets yet.</p>'
        }
      </div>
    </div>
  `);
  return node;
}

function inboxTab() {
  const db = get();
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Enquiries', 'Every contact-form submission, in one place. No live chat exists.')}
      ${dashTable(
        ['Listing', 'From', 'Subject', 'Status', ''],
        db.enquiries
          .slice()
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
          .map(
            (row) => `<tr>
              <td>${esc((db.listings.find((l) => l.id === row.listingId) || {}).title || '–')}</td>
              <td>${esc(row.fromName)}<p class="muted">${esc(row.fromEmail)}</p></td>
              <td>${esc(row.subject)}</td>
              <td>${statusChip(row.status)}</td>
              <td class="cluster">
                <button class="btn btn--ghost btn--sm" type="button" data-view="${esc(
                  row.id
                )}">View</button>
                ${
                  row.status !== 'archived'
                    ? `<button class="btn btn--ghost btn--sm" type="button" data-archive="${esc(
                        row.id
                      )}">Archive</button>`
                    : ''
                }
              </td>
            </tr>`
          ),
        'No enquiries.'
      )}
    </div>
  `);
  node.querySelectorAll('[data-view]').forEach((button) => {
    button.addEventListener('click', () => {
      const row = db.enquiries.find((item) => item.id === button.dataset.view);
      openModal({
        title: row.subject,
        body: `<p>${esc(row.message)}</p>
          <p class="muted">From ${esc(row.fromName)} · ${esc(row.fromEmail)} ·
          ${esc(row.fromPhone || 'no phone')} · prefers ${esc(row.contactPreference)}</p>
          ${
            row.reply
              ? `<div class="enquiry__reply"><p class="enquiry__reply-label">Reply</p><p>${esc(row.reply)}</p></div>`
              : ''
          }`,
        actions: [{ label: 'Close' }],
      });
    });
  });
  node.querySelectorAll('[data-archive]').forEach((button) => {
    button.addEventListener('click', () => {
      mutate(
        (draft) => {
          const row = draft.enquiries.find((item) => item.id === button.dataset.archive);
          row.status = 'archived';
          return draft;
        },
        'enquiry.archived',
        'enquiry',
        button.dataset.archive,
        'Archived'
      );
      navigate('#/admin/inbox');
    });
  });
  return node;
}

/* --- Monetization ---------------------------------------------------------- */

function monetizationTab() {
  const db = get();
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Monetization', 'Plans, orders and the ledger. No payment network is contacted.')}
      <div class="stat-grid">
        ${statCard('Orders', db.orders.length, `${db.orders.filter((o) => o.status === 'paid').length} paid`)}
        ${statCard('Revenue (mock)', money(db.orders.filter((o) => o.status === 'paid').reduce((s, o) => s + o.amount, 0), 'GHS'))}
        ${statCard('Active coupons', db.coupons.filter((c) => c.active).length)}
        ${statCard('Subscriptions', db.subscriptions.filter((s) => s.status === 'active').length)}
      </div>
      <section class="card">
        <div class="card__head"><h2>Plans</h2></div>
        ${dashTable(
          ['Plan', 'Price', 'Listings', 'Features'],
          db.plans.map(
            (plan) => `<tr>
              <td><strong>${esc(plan.name)}</strong></td>
              <td>${esc(plan.price ? money(plan.price, plan.currency) : 'Free')}</td>
              <td>${plan.listingLimit}</td>
              <td>${esc((plan.features || []).join(' · '))}</td>
            </tr>`
          )
        )}
        <form class="form" data-add-coupon style="margin-top:var(--s-4)">
          <div class="form-grid">
            <label class="field"><span>Code</span><input class="input" name="code" required maxlength="20"></label>
            <label class="field"><span>Type</span>
              <select class="input" name="type">
                <option value="percent">Percent</option>
                <option value="fixed">Fixed GHS</option>
              </select></label>
            <label class="field"><span>Value</span><input class="input" name="value" type="number" min="1" value="10"></label>
            <label class="field"><span>Max redemptions</span><input class="input" name="max" type="number" min="1" value="100"></label>
          </div>
          <div class="form__actions"><button class="btn btn--primary btn--sm" type="submit">Add coupon</button></div>
        </form>
      </section>
      <section class="card">
        <div class="card__head"><h2>Orders</h2></div>
        ${dashTable(
          ['Reference', 'Description', 'Amount', 'Status', ''],
          db.orders.map(
            (row) => `<tr>
              <td><code>${esc(row.reference)}</code></td>
              <td>${esc(row.description)}</td>
              <td>${esc(money(row.amount, row.currency))}</td>
              <td>${statusChip(row.status)}</td>
              <td>${
                row.status === 'paid'
                  ? `<button class="btn btn--ghost btn--sm" type="button" data-refund="${esc(
                      row.id
                    )}">Refund</button>`
                  : ''
              }</td>
            </tr>`
          ),
          'No orders.'
        )}
      </section>
      <section class="card">
        <div class="card__head"><h2>Ledger</h2></div>
        ${dashTable(
          ['Date', 'Order', 'Type', 'Amount', 'Method'],
          db.transactions.map(
            (row) => `<tr>
              <td>${esc(formatDate(row.createdAt))}</td>
              <td><code>${esc(row.orderId)}</code></td>
              <td>${esc(row.type)}</td>
              <td>${esc(money(row.amount, row.currency))}</td>
              <td>${esc(row.method)}</td>
            </tr>`
          ),
          'No ledger entries.'
        )}
      </section>
    </div>
  `);
  node.querySelector('[data-add-coupon]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    mutate(
      (draft) => {
        draft.coupons.push({
          id: `cpn_${Date.now().toString(36)}`,
          code: form.code.value.toUpperCase(),
          type: form.type.value,
          value: Number(form.value.value),
          currency: 'GHS',
          expiresAt: new Date(Date.now() + 60 * 86400000).toISOString(),
          maxRedemptions: Number(form.max.value),
          redemptions: 0,
          active: true,
        });
        return draft;
      },
      'coupon.created',
      'coupon',
      form.code.value,
      'Created',
      'Coupon added'
    );
    navigate('#/admin/monetization');
  });
  node.querySelectorAll('[data-refund]').forEach((button) => {
    button.addEventListener('click', () => {
      const order = db.orders.find((item) => item.id === button.dataset.refund);
      mutate(
        (draft) => {
          const row = draft.orders.find((item) => item.id === order.id);
          row.status = 'refunded';
          row.refundedAt = new Date().toISOString();
          draft.transactions.unshift({
            id: `txn_${Date.now().toString(36)}`,
            orderId: order.id,
            userId: order.userId,
            type: 'refund',
            amount: order.amount,
            currency: order.currency,
            method: order.method,
            note: 'Mock refund by admin',
            createdAt: new Date().toISOString(),
          });
          return draft;
        },
        'order.refunded',
        'order',
        order.id,
        'Refunded',
        'Refund recorded'
      );
      navigate('#/admin/monetization');
    });
  });
  return node;
}

/* --- Content --------------------------------------------------------------- */

function contentTab() {
  const db = get();
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Content', 'Edit pages, footer text and legal copy. Changes appear publicly immediately.')}
      <section class="card">
        <div class="card__head"><h2>Pages</h2></div>
        ${dashTable(
          ['Title', 'Slug', 'Kind', ''],
          db.pages.map(
            (page) => `<tr>
              <td><a href="#/page/${esc(page.slug)}">${esc(page.title)}</a></td>
              <td><code>${esc(page.slug)}</code></td>
              <td>${esc(page.kind)}</td>
              <td><button class="btn btn--ghost btn--sm" type="button" data-edit="${esc(
                page.id
              )}">Edit</button></td>
            </tr>`
          ),
          'No pages.'
        )}
      </section>
      <form class="card form" data-footer>
        <h2>Footer blurb</h2>
        <label class="field"><span>Blurb</span>
          <textarea class="input" name="blurb" rows="2" maxlength="220">${esc(
            db.settings.footer.blurb
          )}</textarea></label>
        <label class="field"><span>Legal note</span>
          <input class="input" name="legal" value="${esc(db.settings.footer.legal)}" maxlength="120"></label>
        <div class="form__actions"><button class="btn btn--primary btn--sm" type="submit">Save footer</button></div>
      </form>
    </div>
  `);
  node.querySelectorAll('[data-edit]').forEach((button) => {
    button.addEventListener('click', () => {
      const page = db.pages.find((item) => item.id === button.dataset.edit);
      openModal({
        title: `Edit ${page.title}`,
        body: `<div class="form">
          <label class="field"><span>Title</span><input class="input" id="page-title" value="${esc(
            page.title
          )}"></label>
          <label class="field"><span>Summary</span><input class="input" id="page-summary" value="${esc(
            page.summary
          )}"></label>
          <label class="field"><span>Sections (JSON: [{heading, body}])</span>
            <textarea class="input" id="page-sections" rows="8" style="font-family:monospace">${esc(
              JSON.stringify(page.sections || [], null, 1)
            )}</textarea></label>
          <label class="field"><span>FAQs (JSON: [{q, a}])</span>
            <textarea class="input" id="page-faqs" rows="6" style="font-family:monospace">${esc(
              JSON.stringify(page.faqs || [], null, 1)
            )}</textarea></label>
        </div>`,
        actions: [
          { label: 'Cancel' },
          {
            label: 'Save page',
            tone: 'primary',
            onClick: () => {
              try {
                mutate(
                  (draft) => {
                    const row = draft.pages.find((item) => item.id === page.id);
                    row.title = document.getElementById('page-title').value;
                    row.summary = document.getElementById('page-summary').value;
                    row.sections = JSON.parse(document.getElementById('page-sections').value);
                    row.faqs = JSON.parse(document.getElementById('page-faqs').value);
                    return draft;
                  },
                  'page.updated',
                  'page',
                  page.id,
                  page.title
                );
                navigate('#/admin/content');
              } catch {
                toast('Invalid JSON, nothing saved.', 'error');
              }
            },
          },
        ],
      });
    });
  });
  node.querySelector('[data-footer]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    mutate(
      (draft) => {
        draft.settings.footer.blurb = form.blurb.value;
        draft.settings.footer.legal = form.legal.value;
        return draft;
      },
      'settings.updated',
      'settings',
      'footer',
      'Footer text updated',
      'Footer saved'
    );
    navigate('#/admin/content');
  });
  return node;
}

/* --- Settings (generated from ADMIN_SCHEMA) -------------------------------- */

function settingsTab() {
  const db = get();
  const admin = db.settings.admin;

  const controlFor = (group, field) => {
    const value = admin[group.key]?.[field.key];
    const attr = `data-setting="${esc(group.key)}.${esc(field.key)}"`;

    if (field.type === 'toggle') {
      return `<label class="checkline"><input type="checkbox" ${attr} data-type="toggle" ${
        value ? 'checked' : ''
      }><span>${esc(field.label)}</span></label>`;
    }
    if (field.type === 'select') {
      return `<label class="field"><span>${esc(field.label)}</span>
        <select class="input" ${attr} data-type="select">
          ${(field.options || [])
            .map(
              ([optValue, label]) =>
                `<option value="${esc(optValue)}"${
                  String(value) === String(optValue) ? ' selected' : ''
                }>${esc(label)}</option>`
            )
            .join('')}
        </select></label>`;
    }
    if (field.type === 'multiselect') {
      const current = Array.isArray(value) ? value : [];
      return `<fieldset class="field"><legend>${esc(field.label)}</legend>
        <div class="multiselect">
          ${(field.options || [])
            .map(
              ([optValue, label]) => `<label class="checkline">
                <input type="checkbox" data-setting="${esc(group.key)}.${esc(field.key)}"
                  data-type="multiselect" value="${esc(optValue)}"
                  ${current.includes(optValue) ? 'checked' : ''}>
                <span>${esc(label)}</span>
              </label>`
            )
            .join('')}
        </div></fieldset>`;
    }
    if (field.type === 'tags') {
      const text = Array.isArray(value) ? value.join(', ') : '';
      return `<label class="field"><span>${esc(field.label)}</span>
        <input class="input" ${attr} data-type="tags" value="${esc(text)}"></label>`;
    }
    if (field.type === 'color') {
      return `<label class="field"><span>${esc(field.label)}</span>
        <div class="cluster">
          <input type="color" ${attr} data-type="color" value="${esc(value)}"
            style="width:48px;height:44px;border:0;background:none;padding:0">
          <code>${esc(value)}</code>
        </div></label>`;
    }
    if (field.type === 'textarea') {
      return `<label class="field"><span>${esc(field.label)}</span>
        <textarea class="input" rows="3" ${attr} data-type="textarea">${esc(value ?? '')}</textarea></label>`;
    }
    if (field.type === 'templates') {
      const templates = Array.isArray(value) ? value : [];
      return `<div class="stack">
        ${templates
          .map(
            (template) => `<div class="card">
              <p class="eyebrow">${esc(template.key)}</p>
              <label class="field"><span>Subject</span>
                <input class="input" data-template-subject="${esc(template.key)}" value="${esc(
                  template.subject
                )}"></label>
              <label class="field"><span>Body</span>
                <textarea class="input" rows="3" data-template-body="${esc(
                  template.key
                )}">${esc(template.body)}</textarea></label>
            </div>`
          )
          .join('')}
      </div>`;
    }
    return `<label class="field"><span>${esc(field.label)}</span>
      <input class="input" type="${esc(field.type)}" ${attr} data-type="${esc(field.type)}"
        value="${esc(value ?? '')}"
        ${field.min !== undefined ? `min="${field.min}"` : ''}
        ${field.max !== undefined ? `max="${field.max}"` : ''}
        ${field.step ? `step="${field.step}"` : ''}></label>`;
  };

  const groups = ADMIN_SCHEMA.map(
    (group) => `<section class="card">
      <div class="card__head">
        <div>
          <h2>${icon(group.icon)} ${esc(group.label)}</h2>
          <p class="muted" style="margin:0">${esc(group.blurb || '')}</p>
        </div>
      </div>
      <div class="settings-grid">
        ${group.fields
          .map((field) => {
            const help = field.help ? `<small class="field__help">${esc(field.help)}</small>` : '';
            return `<div>${controlFor(group, field)}${help}</div>`;
          })
          .join('')}
      </div>
    </section>`
  ).join('');

  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Settings', 'Manage the directory, listing forms and account options.')}
      <form data-settings>${groups}</form>
      <div class="wizard__foot">
        <span class="muted">Unsaved changes are discarded on navigation.</span>
        <button class="btn btn--primary" type="submit" form="settings-form">Save settings</button>
      </div>
    </div>
  `);
  const form = node.querySelector('[data-settings]');
  form.id = 'settings-form';

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const patch = {};
    node.querySelectorAll('[data-setting]').forEach((control) => {
      const [groupKey, fieldKey] = control.dataset.setting.split('.');
      const type = control.dataset.type;
      patch[groupKey] = patch[groupKey] || {};
      if (type === 'toggle') {
        patch[groupKey][fieldKey] = control.checked;
      } else if (type === 'multiselect') {
        patch[groupKey][fieldKey] = Array.from(
          node.querySelectorAll(`[data-setting="${groupKey}.${fieldKey}"]:checked`)
        ).map((input) => input.value);
      } else if (type === 'tags') {
        patch[groupKey][fieldKey] = control.value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      } else if (type === 'number') {
        patch[groupKey][fieldKey] = Number(control.value);
      } else {
        patch[groupKey][fieldKey] = control.value;
      }
    });
    patch.email = patch.email || {};
    patch.email.templates = (admin.email.templates || []).map((template) => ({
      key: template.key,
      subject:
        node.querySelector(`[data-template-subject="${esc(template.key)}"]`)?.value ||
        template.subject,
      body:
        node.querySelector(`[data-template-body="${esc(template.key)}"]`)?.value ||
        template.body,
    }));

    mutate(
      (draft) => {
        for (const [groupKey, fields] of Object.entries(patch)) {
          draft.settings.admin[groupKey] = {
            ...(draft.settings.admin[groupKey] || {}),
            ...fields,
          };
        }
        return draft;
      },
      'settings.updated',
      'settings',
      'admin',
      `${Object.keys(patch).join(', ')} updated`,
      'Settings saved'
    );

    const appearance = get().settings.admin.appearance;
    document.documentElement.style.setProperty('--brand', appearance.brandColor);
    document.documentElement.dataset.density = appearance.density;
    document.documentElement.dataset.buttons = appearance.buttonStyle;
    navigate('#/admin/settings');
  });

  return node;
}

/* --- Reports & audit ------------------------------------------------------- */

function analyticsTab() {
  const db = get();
  const revenue = db.orders
    .filter((row) => row.status === 'paid')
    .reduce((sum, row) => sum + row.amount, 0);
  const topCategories = db.categories
    .slice()
    .sort((a, b) => b.listingCount - a.listingCount)
    .slice(0, 6);

  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Reports & audit', 'Derived totals, activity log and the demo outbox.')}
      <div class="stat-grid">
        ${statCard('Listings', db.listings.length)}
        ${statCard('Providers', db.providers.length)}
        ${statCard('Enquiries', db.enquiries.length)}
        ${statCard('Bookings', db.bookings.length)}
        ${statCard('Revenue (mock)', money(revenue, 'GHS'))}
        ${statCard('Analytics events', db.analyticsEvents.length)}
      </div>
      <section class="card">
        <div class="card__head"><h2>Top categories</h2>
          <button class="btn btn--ghost btn--sm" type="button" data-csv>${icon(
            'fa-file-csv'
          )} Export CSV</button></div>
        ${dashTable(
          ['Category', 'Listings', 'Providers'],
          topCategories.map(
            (category) => `<tr>
              <td>${esc(category.name)}</td>
              <td>${category.listingCount}</td>
              <td>${category.providerCount}</td>
            </tr>`
          )
        )}
      </section>
      <section class="card">
        <div class="card__head"><h2>Audit log</h2></div>
        ${dashTable(
          ['When', 'Actor', 'Action', 'Target', 'Detail'],
          db.auditLog.map(
            (row) => `<tr>
              <td>${esc(formatDate(row.createdAt))}</td>
              <td>${esc(row.actorName)}</td>
              <td><code>${esc(row.action)}</code></td>
              <td>${esc(row.target)}${row.targetId ? `: ${esc(row.targetId)}` : ''}</td>
              <td>${esc(truncate(row.detail, 60))}</td>
            </tr>`
          ),
          'No audit entries.'
        )}
      </section>
      <section class="card">
        <div class="card__head"><h2>Outbox (demo emails)</h2></div>
        ${dashTable(
          ['To', 'Subject', 'Template', ''],
          db.outbox.map(
            (row) => `<tr>
              <td>${esc(row.to)}</td>
              <td>${esc(row.subject)}</td>
              <td><code>${esc(row.template)}</code></td>
              <td><button class="btn btn--ghost btn--sm" type="button" data-view="${esc(
                row.id
              )}">View</button></td>
            </tr>`
          ),
          'Nothing in the outbox.'
        )}
      </section>
    </div>
  `);

  node.querySelector('[data-csv]').addEventListener('click', () => {
    const rows = topCategories.map((category) =>
      [category.name, category.listingCount, category.providerCount]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',')
    );
    download('zumah-top-categories.csv', ['category,listings,providers', ...rows].join('\n'));
    toast('CSV exported', 'success');
  });
  node.querySelectorAll('[data-view]').forEach((button) => {
    button.addEventListener('click', () => {
      const row = db.outbox.find((item) => item.id === button.dataset.view);
      openModal({
        title: row.subject,
        body: `<p class="muted">From ${esc(row.from)} · to ${esc(row.to)}</p>
          <p>${esc(row.body)}</p>
          <p class="muted">Nothing was actually emailed, this is the simulated outbox.</p>`,
        actions: [{ label: 'Close' }],
      });
    });
  });
  return node;
}

/* --- Tools ---------------------------------------------------------------- */

function toolsTab() {
  const node = fromHtml(`
    <div class="stack">
      ${adminHead('Tools', 'Backup, restore and reset. Destructive actions confirm first.')}
      <section class="card">
        <h2>Backup &amp; restore</h2>
        <p class="muted">Exports are complete JSON (schema v2). Imports validate before they replace.</p>
        <div class="cluster">
          <button class="btn" type="button" data-export>${icon('fa-download')} Export JSON</button>
          <label class="btn btn--ghost" style="cursor:pointer">
            ${icon('fa-upload')} Import JSON
            <input type="file" accept="application/json,.json" data-import hidden>
          </label>
        </div>
        <p class="muted" data-import-status role="status"></p>
      </section>
      <section class="card">
        <h2>Reset demo data</h2>
        <p class="muted">Rebuilds the deterministic seed and discards every local change.</p>
        <button class="btn btn--primary" type="button" data-reset>${icon(
          'fa-rotate-left'
        )} Reset demo data</button>
      </section>
      <section class="card">
        <h2>Diagnostics</h2>
        ${dashTable(
          ['Metric', 'Value'],
          [
            ['Schema version', get().version],
            ['Revision', get().meta.revision],
            ['Seed version', get().meta.seedVersion],
            ['Listings', get().listings.length],
            ['Users', get().users.length],
            ['Reviews', get().reviews.length],
          ].map(([label, value]) => `<tr><td>${esc(label)}</td><td>${esc(String(value))}</td></tr>`)
        )}
      </section>
    </div>
  `);

  node.querySelector('[data-export]').addEventListener('click', () => {
    download('zumah-backup.json', exportJson());
    toast('Backup exported', 'success');
  });
  node.querySelector('[data-import]').addEventListener('change', (event) => {
    const file = event.target.files[0];
    const status = node.querySelector('[data-import-status]');
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importJson(String(reader.result));
      status.textContent = result.ok
        ? 'Backup imported and validated.'
        : `Import rejected: ${result.reason}.`;
      if (result.ok) toast('Backup imported', 'success');
    };
    reader.readAsText(file);
  });
  node.querySelector('[data-reset]').addEventListener('click', () => {
    openModal({
      title: 'Reset all demo data?',
      body: '<p>This restores the seed and discards every local change, listings, settings, orders, the lot.</p>',
      actions: [
        { label: 'Cancel' },
        {
          label: 'Reset',
          tone: 'primary',
          onClick: () => {
            reset();
            toast('Demo data restored', 'success');
            navigate('#/admin');
          },
        },
      ],
    });
  });
  return node;
}
