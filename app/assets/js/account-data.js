/* ==========================================================================
   Zumah, account mutations
   One place for every write triggered from the customer/provider area, so
   capability and ownership checks cannot be skipped by a stray button.
   All money is integer cedis; all timestamps are ISO strings.
   ========================================================================== */

import { get, update } from './store.js';
import { currentUser, can, notify, sendMail, audit } from './auth.js';
import { uid, slugify } from './util.js';

const now = () => new Date().toISOString();

function guard(capability, resource = null) {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  if (!can(user, capability, resource)) return { ok: false, reason: 'forbidden' };
  return { ok: true, user };
}

/* --- Favourites and compare ----------------------------------------------- */

export function isFavorite(listingId) {
  const user = currentUser();
  if (!user) return false;
  return get().favorites.some((row) => row.userId === user.id && row.listingId === listingId);
}

export function toggleFavorite(listingId) {
  const check = guard('favorite');
  if (!check.ok) return check;
  const existing = get().favorites.find(
    (row) => row.userId === check.user.id && row.listingId === listingId
  );
  const result = update((draft) => {
    if (existing) {
      draft.favorites = draft.favorites.filter((row) => row.id !== existing.id);
    } else {
      draft.favorites.push({
        id: uid('fav'),
        userId: check.user.id,
        listingId,
        createdAt: now(),
      });
    }
    return draft;
  });
  return { ...result, saved: !existing };
}

export function compareIds() {
  const user = currentUser();
  return user
    ? get().compare.filter((row) => row.userId === user.id).map((row) => row.listingId)
    : [];
}

export const COMPARE_LIMIT = 4;

export function toggleCompare(listingId) {
  const check = guard('compare');
  if (!check.ok) return check;
  const rows = get().compare.filter((row) => row.userId === check.user.id);
  const existing = rows.find((row) => row.listingId === listingId);
  if (!existing && rows.length >= COMPARE_LIMIT) {
    return { ok: false, reason: `Compare holds up to ${COMPARE_LIMIT} listings. Remove one first.` };
  }
  const result = update((draft) => {
    if (existing) draft.compare = draft.compare.filter((row) => row.id !== existing.id);
    else
      draft.compare.push({
        id: uid('cmp'),
        userId: check.user.id,
        listingId,
        createdAt: now(),
      });
    return draft;
  });
  return { ...result, added: !existing };
}

export function clearCompare() {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  return update((draft) => {
    draft.compare = draft.compare.filter((row) => row.userId !== user.id);
    return draft;
  });
}

/* --- Enquiries ------------------------------------------------------------ */

export function submitEnquiry({ listingId, name, email, phone, subject, message, preference }) {
  const listing = get().listings.find((item) => item.id === listingId);
  if (!listing) return { ok: false, reason: 'That listing no longer exists.' };
  if (!subject || subject.trim().length < 4) {
    return { ok: false, reason: 'Add a short subject.', field: 'subject' };
  }
  if (!message || message.trim().length < 15) {
    return { ok: false, reason: 'Describe the work in a sentence or two.', field: 'message' };
  }
  const user = currentUser();
  const result = update((draft) => {
    draft.enquiries.unshift({
      id: uid('enq'),
      listingId,
      providerId: listing.providerId,
      fromUserId: user ? user.id : null,
      fromName: name,
      fromEmail: email,
      fromPhone: phone,
      subject: subject.trim(),
      message: message.trim(),
      contactPreference: preference,
      status: 'new',
      createdAt: now(),
      readAt: null,
      reply: null,
      repliedAt: null,
    });
    return draft;
  });
  if (result.ok) {
    notify(
      get().users.find((u) => u.providerId === listing.providerId)?.id || null,
      'enquiry',
      'New enquiry',
      `${name} asked about "${listing.title}".`,
      '#/account/enquiries'
    );
    sendMail('enquiry_received', 'provider@zumah.example', {
      name,
      title: listing.title,
    });
  }
  return result;
}

export function setEnquiryStatus(id, status) {
  const check = guard('lead.respond');
  if (!check.ok) return check;
  return update((draft) => {
    const row = draft.enquiries.find((item) => item.id === id);
    if (!row) return draft;
    row.status = status;
    if (status !== 'new' && !row.readAt) row.readAt = now();
    return draft;
  });
}

export function replyToEnquiry(id, body) {
  const check = guard('lead.respond');
  if (!check.ok) return check;
  if (!body || body.trim().length < 5) return { ok: false, reason: 'Write a reply first.' };
  return update((draft) => {
    const row = draft.enquiries.find((item) => item.id === id);
    if (!row) return draft;
    row.reply = body.trim();
    row.repliedAt = now();
    row.status = 'replied';
    return draft;
  });
}

/* --- Service requests and quotes ------------------------------------------ */

export function createRequest({ title, description, categorySlug, locationId, budget, neededBy, preference }) {
  const check = guard('request.create');
  if (!check.ok) return check;
  if (!title || title.trim().length < 5) {
    return { ok: false, reason: 'Give the request a short title.', field: 'title' };
  }
  if (!description || description.trim().length < 20) {
    return { ok: false, reason: 'Describe what needs doing (20+ characters).', field: 'description' };
  }
  const db = get();
  const category = db.categories.find((item) => item.slug === categorySlug) || db.categories[0];
  const location = db.locations.find((item) => item.id === locationId) || db.locations[0];
  const id = uid('req');
  const matched = db.providers
    .filter((provider) => provider.categoryIds.includes(category.id))
    .slice(0, 4)
    .map((provider) => provider.id);

  const result = update((draft) => {
    draft.serviceRequests.unshift({
      id,
      customerId: check.user.id,
      customerName: check.user.name,
      title: title.trim(),
      description: description.trim(),
      categoryId: category.id,
      categorySlug: category.slug,
      categoryName: category.name,
      locationId: location.id,
      regionId: location.parentId || location.id,
      budget: budget || 'Open to quotes',
      neededBy: neededBy || null,
      contactPreference: preference || 'phone',
      status: 'open',
      matchedProviderIds: matched,
      awardedQuoteId: null,
      createdAt: now(),
      closedAt: null,
    });
    return draft;
  });
  if (result.ok) {
    matched.forEach((providerId) => {
      const owner = db.users.find((user) => user.providerId === providerId);
      if (owner) {
        notify(owner.id, 'request', 'New matching request', title.trim(), '#/account/requests');
      }
    });
  }
  return { ...result, id };
}

export function submitQuote({ requestId, amount, timeframeDays, note }) {
  const check = guard('quote.create');
  if (!check.ok) return check;
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) {
    return { ok: false, reason: 'Enter a quote amount in cedis.', field: 'amount' };
  }
  const provider = check.user.providerId;
  if (!provider) return { ok: false, reason: 'Your account has no provider profile.' };

  const result = update((draft) => {
    const request = draft.serviceRequests.find((item) => item.id === requestId);
    if (!request) return draft;
    draft.quotes.unshift({
      id: uid('quo'),
      requestId,
      providerId: provider,
      providerName: get().providers.find((p) => p.id === provider)?.name || 'Provider',
      amount: Math.round(value),
      currency: 'GHS',
      timeframeDays: Number(timeframeDays) || 7,
      note: note || '',
      status: 'submitted',
      createdAt: now(),
      decidedAt: null,
    });
    if (request.status === 'open') request.status = 'quoted';
    return draft;
  });
  if (result.ok) {
    const request = get().serviceRequests.find((item) => item.id === requestId);
    if (request) {
      notify(
        request.customerId,
        'quote',
        'Quote received',
        `A provider quoted GHS ${Math.round(value)}.`,
        '#/account/requests'
      );
    }
  }
  return result;
}

export function decideQuote(quoteId, decision) {
  const check = guard('quote.accept');
  if (!check.ok) return check;
  const quote = get().quotes.find((item) => item.id === quoteId);
  if (!quote) return { ok: false, reason: 'Quote not found.' };
  return update((draft) => {
    const row = draft.quotes.find((item) => item.id === quoteId);
    row.status = decision === 'accept' ? 'accepted' : 'declined';
    row.decidedAt = now();
    if (decision === 'accept') draft.quotes
      .filter(
        (item) => item.requestId === row.requestId && item.id !== quoteId && item.status === 'submitted'
      )
      .forEach((other) => {
        other.status = 'declined';
        other.decidedAt = now();
      });
    const request = draft.serviceRequests.find((item) => item.id === row.requestId);
    if (request) {
      const hasOffers = draft.quotes.some((item) => item.requestId === row.requestId && item.status === 'submitted');
      request.status = decision === 'accept' ? 'awarded' : hasOffers ? 'quoted' : 'open';
      request.awardedQuoteId = decision === 'accept' ? quoteId : null;
    }
    return draft;
  });
}

export function closeRequest(requestId) {
  const check = guard('request.create');
  if (!check.ok) return check;
  return update((draft) => {
    const request = draft.serviceRequests.find((item) => item.id === requestId);
    if (!request) return draft;
    request.status = 'closed';
    request.closedAt = now();
    return draft;
  });
}

/* --- Bookings ------------------------------------------------------------- */

const BOOKING_ACTIVE = ['requested', 'confirmed'];

export function createBooking({ listingId, date, time, note }) {
  const check = guard('booking.create');
  if (!check.ok) return check;
  if (!date) return { ok: false, reason: 'Choose a date.', field: 'date' };
  if (!time) return { ok: false, reason: 'Choose a time.', field: 'time' };
  const listing = get().listings.find((item) => item.id === listingId);
  if (!listing) return { ok: false, reason: 'Listing not found.' };

  const clash = get().bookings.find(
    (row) =>
      row.providerId === listing.providerId &&
      row.date === date &&
      row.time === time &&
      BOOKING_ACTIVE.includes(row.status)
  );
  if (clash) {
    return {
      ok: false,
      reason: `That provider already has a ${clash.status} appointment at ${time} on ${date}.`,
    };
  }

  const result = update((draft) => {
    draft.bookings.unshift({
      id: uid('bkg'),
      listingId,
      providerId: listing.providerId,
      customerId: check.user.id,
      customerName: check.user.name,
      date,
      time,
      note: note || '',
      status: 'requested',
      createdAt: now(),
      decidedAt: null,
      rescheduleReason: null,
    });
    return draft;
  });
  if (result.ok) {
    const owner = get().users.find((user) => user.providerId === listing.providerId);
    if (owner) {
      notify(
        owner.id,
        'booking',
        'Booking request',
        `${check.user.name} asked for ${date} ${time}.`,
        '#/account/bookings'
      );
    }
  }
  return result;
}

export function setBookingStatus(id, status, reason = '') {
  const user = currentUser();
  const row = get().bookings.find((item) => item.id === id);
  if (!user || !row) return { ok: false, reason: 'signin' };
  const isOwner = row.customerId === user.id && status === 'cancelled';
  if (!can(user, 'booking.manage') && !isOwner) return { ok: false, reason: 'forbidden' };
  const result = update((draft) => {
    const target = draft.bookings.find((item) => item.id === id);
    if (!target) return draft;
    target.status = status;
    target.decidedAt = now();
    if (reason) target.rescheduleReason = reason;
    return draft;
  });
  if (result.ok && status !== 'requested') {
    notify(
      row.customerId,
      'booking',
      `Booking ${status}`,
      reason || `The provider marked your booking as ${status}.`,
      '#/account/bookings'
    );
  }
  return result;
}

/* --- Reviews -------------------------------------------------------------- */

export function submitReview({ listingId, rating, body }) {
  const check = guard('listing.review');
  if (!check.ok) return check;
  const settings = get().settings.admin.reviews;
  if (!settings.enabled) return { ok: false, reason: 'Reviews are switched off for this demo.' };
  const value = Number(rating);
  if (!(value >= 1 && value <= 5)) return { ok: false, reason: 'Choose a rating from 1 to 5.' };
  if (!body || body.trim().length < (settings.minLength || 20)) {
    return {
      ok: false,
      reason: `Write at least ${settings.minLength || 20} characters.`,
      field: 'body',
    };
  }
  const db = get();
  const listing = db.listings.find((item) => item.id === listingId);
  if (!listing) return { ok: false, reason: 'Listing not found.' };
  if (listing.providerId === check.user.providerId) {
    return { ok: false, reason: 'You cannot review your own listing.' };
  }
  if (
    settings.duplicatePrevention &&
    db.reviews.some((row) => row.userId === check.user.id && row.listingId === listingId)
  ) {
    return { ok: false, reason: 'You have already reviewed this listing.' };
  }
  const status = settings.moderation === 'manual' ? 'pending' : 'published';
  const result = update((draft) => {
    draft.reviews.unshift({
      id: uid('rev'),
      listingId,
      providerId: listing.providerId,
      userId: check.user.id,
      authorName: check.user.name,
      rating: Math.round(value),
      body: body.trim(),
      verifiedJob: draft.enquiries.some(
        (row) => row.listingId === listingId && row.fromUserId === check.user.id
      ),
      status,
      reply: null,
      repliedAt: null,
      createdAt: now(),
    });
    return draft;
  });
  if (result.ok) {
    recalculateRating(listingId);
    const owner = db.users.find((user) => user.providerId === listing.providerId);
    if (owner) {
      notify(
        owner.id,
        'review',
        'New review',
        `${check.user.name} rated ${Math.round(value)}/5.`,
        '#/account/analytics'
      );
    }
  }
  return { ...result, status };
}

/** Recompute listing and provider scores from published reviews only. */
export function recalculateRating(listingId) {
  return update((draft) => {
    const live = draft.reviews.filter(
      (row) => row.listingId === listingId && row.status === 'published'
    );
    const listing = draft.listings.find((item) => item.id === listingId);
    if (!listing) return draft;
    listing.reviewCount = live.length;
    listing.rating = live.length
      ? Math.round((live.reduce((sum, row) => sum + row.rating, 0) / live.length) * 10) / 10
      : 0;
    const provider = draft.providers.find((item) => item.id === listing.providerId);
    if (provider) {
      const all = draft.reviews.filter(
        (row) => row.providerId === provider.id && row.status === 'published'
      );
      provider.reviewCount = all.length;
      provider.rating = all.length
        ? Math.round((all.reduce((sum, row) => sum + row.rating, 0) / all.length) * 10) / 10
        : 0;
    }
    return draft;
  });
}

export function replyToReview(reviewId, body) {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  const settings = get().settings.admin.reviews;
  if (!settings.allowReplies) return { ok: false, reason: 'Provider replies are switched off.' };
  const review = get().reviews.find((row) => row.id === reviewId);
  if (!review) return { ok: false, reason: 'Review not found.' };
  const owns =
    user.role === 'admin' ||
    user.providerId === review.providerId ||
    get().providers.find((p) => p.id === review.providerId)?.ownerUserId === user.id;
  if (!owns) return { ok: false, reason: 'forbidden' };
  if (!body || body.trim().length < 3) return { ok: false, reason: 'Write a short reply.' };
  return update((draft) => {
    const row = draft.reviews.find((item) => item.id === reviewId);
    row.reply = body.trim();
    row.repliedAt = now();
    return draft;
  });
}

/* --- Listings (create / edit / lifecycle) ---------------------------------- */

function recomputeCounts(draft) {
  draft.providers.forEach((provider) => {
    provider.listingIds = draft.listings
      .filter((item) => item.providerId === provider.id)
      .map((item) => item.id);
    provider.listingCount = provider.listingIds.length;
  });
  draft.categories.forEach((category) => {
    category.listingCount = draft.listings.filter(
      (item) => item.categoryId === category.id && item.status === 'published'
    ).length;
  });
  return draft;
}

/**
 * Create or update a listing. Honours the admin auto-publish / re-approval
 * settings, so one code path drives acceptance tests E03, E04 and E05.
 */
export function saveListing(input) {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  const db = get();
  const settings = db.settings.admin;
  const isEdit = Boolean(input.id);
  const isDraft = input.status === 'draft';
  const existing = isEdit ? db.listings.find((item) => item.id === input.id) : null;
  if (isEdit && !existing) return { ok: false, reason: 'Listing not found.' };
  if (isEdit && !can(user, 'listing.edit.own', existing)) return { ok: false, reason: 'forbidden' };
  if (!isEdit && !can(user, 'listing.create')) return { ok: false, reason: 'forbidden' };

  if (!input.title || input.title.trim().length < 5) {
    return { ok: false, reason: 'Give the service a title (5+ characters).', field: 'title' };
  }
  if (!isDraft && settings.submission.requireCategory && !input.categorySlug) {
    return { ok: false, reason: 'Choose a category.', field: 'category' };
  }
  if (!isDraft && settings.submission.requireLocation && !input.locationId) {
    return { ok: false, reason: 'Choose a location.', field: 'location' };
  }
  if (
    !isDraft && settings.submission.requireDescription &&
    (!input.description || input.description.trim().length < 40)
  ) {
    return {
      ok: false,
      reason: 'Describe the service in at least 40 characters.',
      field: 'description',
    };
  }
  if (!isDraft && settings.submission.requirePrice && !input.price && input.priceType !== 'quote') {
    return { ok: false, reason: 'Enter a price or choose "quote on request".', field: 'price' };
  }

  const category =
    db.categories.find((item) => item.slug === input.categorySlug);
  const location = db.locations.find((item) => item.id === input.locationId);
  const region = location && (db.locations.find((item) => item.id === location.parentId) || location);
  if (!isDraft && input.categorySlug && !category) return { ok: false, reason: 'Choose a valid category.' };
  if (!isDraft && input.locationId && !location) return { ok: false, reason: 'Choose a valid location.' };
  const providerId = user.providerId || (existing ? existing.providerId : null);
  if (!providerId) return { ok: false, reason: 'Your account has no provider profile yet.' };
  const provider = db.providers.find((item) => item.id === providerId);

  const publishNow = settings.general.autoPublish;
  // Final submission of a saved draft follows the new-listing moderation policy.
  let status = existing && existing.status !== 'draft'
    ? existing.status
    : publishNow
      ? 'published'
      : settings.general.defaultStatus;
  if (existing && existing.status === 'published' && settings.submission.editNeedsApproval && !publishNow) {
    status = 'pending';
  }
  if (input.status === 'draft') status = 'draft';
  if (user.role === 'admin' && input.status) status = input.status;

  const expiryDays = Number(settings.general.expiryDays) || 365;
  const expiresAt = new Date(Date.now() + expiryDays * 86400000).toISOString();
  const id = existing ? existing.id : uid('lst');
  const slugBase = slugify(input.title);
  const slugTaken = db.listings.some((item) => item.slug === slugBase && item.id !== id);
  const slug = slugTaken ? `${slugBase}-${id.slice(-4)}` : slugBase;

  const result = update((draft) => {
    const record = {
      id,
      slug,
      title: input.title.trim(),
      summary: (input.summary || input.description || '').slice(0, 180),
      description: (input.description || '').trim(),
      providerId,
      providerName: provider ? provider.name : user.name,
      categoryId: category?.id || '',
      categorySlug: category?.slug || '',
      categoryName: category?.name || '',
      subcategory: input.subcategory || '',
      regionId: region?.id || '',
      locationId: location?.id || '',
      address: input.address || '',
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      priceType: input.priceType || 'quote',
      price: Number(input.price) || 0,
      priceNote: input.priceNote || '',
      currency: 'GHS',
      hours: input.hours || 'Mon–Sat · 08:00–18:00',
      images: Array.isArray(input.images)
        ? input.images.slice(0, draft.settings.admin.submission.maxImages)
        : [],
      customFields: input.customFields || {},
      faq: input.faq || [],
      faqs: Array.isArray(input.faq)
        ? input.faq.map((item) => ({ question: item.q, answer: item.a }))
        : [],
      offers: input.offers || [],
      verified: provider ? provider.verified : false,
      featured: existing ? existing.featured : false,
      featuredUntil: existing ? existing.featuredUntil : null,
      rating: existing ? existing.rating : 0,
      reviewCount: existing ? existing.reviewCount : 0,
      views: existing ? existing.views : 0,
      responseMins: provider ? provider.responseMins : 45,
      status,
      planId: input.planId || (existing ? existing.planId : 'plan_free'),
      createdAt: existing ? existing.createdAt : now(),
      updatedAt: now(),
      expiresAt: existing ? existing.expiresAt : expiresAt,
      rejectionReason: existing ? existing.rejectionReason : null,
      sortIndex: existing ? existing.sortIndex : draft.listings.length,
      moderationNote: existing ? existing.moderationNote : null,
      ownerUserId: user.id,
    };
    if (existing) Object.assign(draft.listings.find((item) => item.id === id), record);
    else draft.listings.unshift(record);
    recomputeCounts(draft);
    return draft;
  });

  if (result.ok) {
    audit(isEdit ? 'listing.updated' : 'listing.created', 'listing', id, `${input.title} → ${status}`);
    if (status !== 'draft') sendMail('listing_submitted', user.email, { title: input.title });
    notify(
      user.id,
      'listing',
      isEdit ? 'Listing updated' : 'Listing created',
      status === 'published' ? 'Your listing is live.' : status === 'draft' ? 'Your draft is saved.' : 'Your listing is waiting for a moderator.',
      `#/listing/${slug}`
    );
  }
  return { ...result, id, slug, status };
}

export function setListingStatus(id, status, reason = '') {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  const listing = get().listings.find((item) => item.id === id);
  if (!listing) return { ok: false, reason: 'Listing not found.' };
  const admin = user.role === 'admin';
  const owner = can(user, 'listing.archive.own', listing);
  if (!admin && !owner) return { ok: false, reason: 'forbidden' };
  if (!admin && !['draft', 'archived', 'pending'].includes(status)) {
    return { ok: false, reason: 'Only a moderator can publish a listing.' };
  }
  const db = get();
  const ownerUser = db.users.find((item) => item.providerId === listing.providerId);
  const result = update((draft) => {
    const row = draft.listings.find((item) => item.id === id);
    row.status = status;
    row.updatedAt = now();
    if (reason) row.rejectionReason = reason;
    if (status === 'published') {
      row.rejectionReason = null;
      const days = Number(draft.settings.admin.general.expiryDays) || 365;
      row.expiresAt = new Date(Date.now() + days * 86400000).toISOString();
    }
    recomputeCounts(draft);
    return draft;
  });
  if (result.ok) {
    audit(`listing.${status}`, 'listing', id, reason || `${listing.title} set to ${status}`);
    if (ownerUser) {
      const key =
        status === 'published'
          ? 'listing_approved'
          : status === 'rejected'
            ? 'listing_rejected'
            : null;
      if (key) sendMail(key, ownerUser.email, { title: listing.title, reason });
      notify(
        ownerUser.id,
        'listing',
        `Listing ${status}`,
        reason || `${listing.title} was marked ${status}.`,
        '#/account/listings'
      );
    }
  }
  return result;
}

export function duplicateListing(id) {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  const source = get().listings.find((item) => item.id === id);
  if (!source) return { ok: false, reason: 'Listing not found.' };
  if (!can(user, 'listing.duplicate.own', source)) return { ok: false, reason: 'forbidden' };
  const copyId = uid('lst');
  const result = update((draft) => {
    draft.listings.unshift({
      ...source,
      id: copyId,
      slug: `${source.slug}-copy-${copyId.slice(-4)}`,
      title: `${source.title} (copy)`,
      status: 'draft',
      featured: false,
      createdAt: now(),
      updatedAt: now(),
      rating: 0,
      reviewCount: 0,
      ownerUserId: user.id,
    });
    recomputeCounts(draft);
    return draft;
  });
  if (result.ok) audit('listing.duplicated', 'listing', copyId, `From ${source.title}`);
  return { ...result, id: copyId };
}

export function renewListing(id) {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  const listing = get().listings.find((item) => item.id === id);
  if (!listing) return { ok: false, reason: 'Listing not found.' };
  if (!can(user, 'listing.renew.own', listing)) return { ok: false, reason: 'forbidden' };
  const days = Number(get().settings.admin.general.expiryDays) || 365;
  const result = update((draft) => {
    const row = draft.listings.find((item) => item.id === id);
    row.expiresAt = new Date(Date.now() + days * 86400000).toISOString();
    row.updatedAt = now();
    if (row.status === 'expired') row.status = 'published';
    return draft;
  });
  if (result.ok) audit('listing.renewed', 'listing', id, `Extended by ${days} days`);
  return result;
}

/* --- Profile, preferences, notifications, support --------------------------- */

export function saveProfile(patch) {
  const check = guard('profile.edit');
  if (!check.ok) return check;
  return update((draft) => {
    const user = draft.users.find((item) => item.id === check.user.id);
    Object.assign(user, {
      name: patch.name || user.name,
      phone: patch.phone || '',
      about: patch.about || '',
      website: patch.website || '',
      updatedAt: now(),
    });
    if (user.providerId) {
      const provider = draft.providers.find((item) => item.id === user.providerId);
      if (provider) {
        Object.assign(provider, {
          name: patch.name || provider.name,
          tagline: patch.tagline || provider.tagline,
          bio: patch.about || provider.bio,
          phone: patch.phone || provider.phone,
          email: patch.email || provider.email,
          website: patch.website || provider.website,
          hours: patch.hours || provider.hours,
          type: patch.type || provider.type,
        });
      }
    }
    return draft;
  });
}

export function savePreferences(patch) {
  const check = guard('profile.edit');
  if (!check.ok) return check;
  return update((draft) => {
    const user = draft.users.find((item) => item.id === check.user.id);
    user.preferences = { ...user.preferences, ...patch };
    if (patch.notifications) {
      user.notifications = { ...user.notifications, ...patch.notifications };
    }
    return draft;
  });
}

export function setNotificationRead(id, read = true) {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  return update((draft) => {
    const row = draft.notifications.find((item) => item.id === id && item.userId === user.id);
    if (row) row.read = read;
    return draft;
  });
}

export function markAllNotificationsRead() {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  return update((draft) => {
    draft.notifications.forEach((row) => {
      if (row.userId === user.id) row.read = true;
    });
    return draft;
  });
}

export function createTicket({ subject, message }) {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  if (!subject || subject.trim().length < 5) {
    return { ok: false, reason: 'Add a subject (5+ characters).', field: 'subject' };
  }
  if (!message || message.trim().length < 15) {
    return { ok: false, reason: 'Describe the problem in a sentence or two.', field: 'message' };
  }
  return update((draft) => {
    draft.supportTickets.unshift({
      id: uid('tkt'),
      userId: user.id,
      userName: user.name,
      subject: subject.trim(),
      message: message.trim(),
      status: 'open',
      createdAt: now(),
      replies: [],
    });
    return draft;
  });
}

/* --- Verification and claims ---------------------------------------------- */

export function submitVerification({ kind, documents }) {
  const check = guard('verification.submit');
  if (!check.ok) return check;
  if (!check.user.providerId) return { ok: false, reason: 'No provider profile on this account.' };
  const existing = get().verificationRequests.find(
    (row) => row.providerId === check.user.providerId && row.status === 'pending'
  );
  if (existing) return { ok: false, reason: 'A verification request is already pending.' };
  const result = update((draft) => {
    draft.verificationRequests.unshift({
      id: uid('ver'),
      providerId: check.user.providerId,
      userId: check.user.id,
      kind,
      documents: documents && documents.length ? documents : ['synthetic-evidence-demo.pdf'],
      status: 'pending',
      submittedAt: now(),
      decidedAt: null,
      reason: null,
    });
    return draft;
  });
  if (result.ok) audit('verification.submitted', 'provider', check.user.providerId, kind);
  return result;
}

export function submitClaim({ listingId, name, email, phone, relationship, evidence }) {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin' };
  if (!can(user, 'claim.create')) return { ok: false, reason: 'forbidden' };
  if (!name || name.trim().length < 2) return { ok: false, reason: 'Enter your name.', field: 'name' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) {
    return { ok: false, reason: 'Enter a valid email address.', field: 'email' };
  }
  const listing = get().listings.find((item) => item.id === listingId);
  if (!listing) return { ok: false, reason: 'Listing not found.' };
  if (get().claims.some((row) => row.listingId === listingId && row.status === 'pending')) {
    return { ok: false, reason: 'A claim for this listing is already awaiting review.' };
  }
  const result = update((draft) => {
    draft.claims.unshift({
      id: uid('clm'),
      listingId,
      providerId: listing.providerId,
      claimantUserId: user.id,
      claimantName: name.trim(),
      claimantEmail: email.trim(),
      claimantPhone: phone || '',
      relationship: relationship || 'I run this business',
      evidence: evidence || 'synthetic-evidence-demo.pdf',
      status: 'pending',
      createdAt: now(),
      decidedAt: null,
      reason: null,
    });
    return draft;
  });
  if (result.ok) audit('claim.submitted', 'listing', listingId, `Claim by ${name}`);
  return result;
}

/* --- Analytics -------------------------------------------------------------
   Local-only counters. Respects the cookie preference saved in the footer.
   -------------------------------------------------------------------------- */

const SESSION_ID = `sess_live_${Math.random().toString(36).slice(2, 8)}`;

function analyticsAllowed() {
  try {
    const raw = window.localStorage.getItem('zumah:v1:cookies');
    return raw ? JSON.parse(raw).analytics !== false : true;
  } catch {
    return true;
  }
}

/** Record one interaction ('view' | 'contact' | 'favorite' | 'compare' | 'enquiry'). */
export function trackEvent(listingId, type) {
  if (!analyticsAllowed()) return { ok: true, skipped: true };
  const listing = get().listings.find((item) => item.id === listingId);
  if (!listing) return { ok: false, reason: 'missing' };
  return update((draft) => {
    const row = draft.listings.find((item) => item.id === listingId);
    if (type === 'view') row.views = (row.views || 0) + 1;
    draft.analyticsEvents.unshift({
      id: uid('evt'),
      listingId,
      providerId: row.providerId,
      type,
      sessionId: SESSION_ID,
      createdAt: new Date().toISOString(),
    });
    draft.analyticsEvents = draft.analyticsEvents.slice(0, 1500);
    return draft;
  });
}

/** Aggregate events for a provider or a set of listings. */
export function eventSummary({ providerId = null, listingIds = null, days = 30 }) {
  const since = Date.now() - days * 86400000;
  const rows = get().analyticsEvents.filter((row) => {
    if (new Date(row.createdAt).getTime() < since) return false;
    if (providerId) return row.providerId === providerId;
    if (listingIds) return listingIds.includes(row.listingId);
    return true;
  });
  const count = (type) => rows.filter((row) => row.type === type).length;
  return {
    impressions: count('impression'),
    views: count('view'),
    contacts: count('contact'),
    favorites: count('favorite'),
    compares: count('compare'),
    enquiries: count('enquiry'),
    total: rows.length,
  };
}

/* --- Billing --------------------------------------------------------------
   Simulated only: an order and a ledger entry are written, no money moves and
   no card number is ever collected.
   -------------------------------------------------------------------------- */

function priceWithCoupon(amount, couponCode) {
  if (!couponCode) return { amount, discount: 0, code: null };
  const coupon = get().coupons.find(
    (row) => row.code.toUpperCase() === couponCode.toUpperCase() && row.active
  );
  if (!coupon) return { amount, discount: 0, code: null, invalid: true };
  const discount =
    coupon.type === 'percent'
      ? Math.round((amount * coupon.value) / 100)
      : Math.min(coupon.value, amount);
  return { amount: Math.max(0, amount - discount), discount, code: coupon.code };
}

export function buyPlan({ planId, method, couponCode }) {
  const check = guard('billing.manage');
  if (!check.ok) return check;
  const db = get();
  const plan = db.plans.find((item) => item.id === planId);
  if (!plan) return { ok: false, reason: 'Plan not found.' };
  const priced = priceWithCoupon(plan.price, couponCode);
  if (priced.invalid) return { ok: false, reason: 'That coupon code is not valid.', field: 'coupon' };

  const orderId = uid('ord');
  const until = new Date(Date.now() + 30 * 86400000).toISOString();
  const result = update((draft) => {
    draft.orders.unshift({
      id: orderId,
      userId: check.user.id,
      providerId: check.user.providerId,
      kind: 'plan',
      planId,
      listingId: null,
      description: `${plan.name} plan, monthly`,
      amount: priced.amount,
      listAmount: plan.price,
      discount: priced.discount,
      currency: 'GHS',
      couponCode: priced.code,
      status: 'paid',
      method,
      reference: `ZUM-${String(method).toUpperCase()}-${1000 + draft.orders.length}`,
      createdAt: now(),
      paidAt: now(),
    });
    draft.transactions.unshift({
      id: uid('txn'),
      orderId,
      userId: check.user.id,
      type: 'charge',
      amount: priced.amount,
      currency: 'GHS',
      method,
      note: 'Simulated payment',
      createdAt: now(),
    });
    const existing = draft.subscriptions.find(
      (row) => row.providerId === check.user.providerId && row.status === 'active'
    );
    if (existing) {
      existing.planId = planId;
      existing.renewsAt = until;
      existing.orderId = orderId;
    } else {
      draft.subscriptions.push({
        id: uid('sub'),
        providerId: check.user.providerId,
        planId,
        status: 'active',
        startedAt: now(),
        renewsAt: until,
        cancelledAt: null,
        orderId,
      });
    }
    if (priced.code) {
      const coupon = draft.coupons.find((row) => row.code === priced.code);
      if (coupon) {
        coupon.redemptions += 1;
        coupon.active = coupon.redemptions < coupon.maxRedemptions;
      }
    }
    return draft;
  });
  if (result.ok) {
    sendMail('order_paid', check.user.email, { orderId, until: until.slice(0, 10) });
    audit('order.paid', 'order', orderId, `${plan.name} plan, GHS ${priced.amount}`);
  }
  return { ...result, orderId, amount: priced.amount };
}

export function buyFeatured({ listingId, method }) {
  const check = guard('promotion.buy');
  if (!check.ok) return check;
  const settings = get().settings.admin.monetization;
  if (!settings.enabled) return { ok: false, reason: 'Paid placement is switched off.' };
  const listing = get().listings.find((item) => item.id === listingId);
  if (!listing) return { ok: false, reason: 'Listing not found.' };
  if (listing.providerId !== check.user.providerId) return { ok: false, reason: 'forbidden' };

  const until = new Date(Date.now() + settings.featuredDays * 86400000).toISOString();
  const orderId = uid('ord');
  const result = update((draft) => {
    const target = draft.listings.find((item) => item.id === listingId);
    target.featured = true;
    target.featuredUntil = until;
    draft.orders.unshift({
      id: orderId,
      userId: check.user.id,
      providerId: check.user.providerId,
      kind: 'featured',
      planId: null,
      listingId,
      description: `Featured placement, ${listing.title}`,
      amount: settings.featuredFee,
      listAmount: settings.featuredFee,
      discount: 0,
      currency: 'GHS',
      couponCode: null,
      status: 'paid',
      method,
      reference: `ZUM-${String(method).toUpperCase()}-${1000 + draft.orders.length}`,
      createdAt: now(),
      paidAt: now(),
    });
    draft.transactions.unshift({
      id: uid('txn'),
      orderId,
      userId: check.user.id,
      type: 'charge',
      amount: settings.featuredFee,
      currency: 'GHS',
      method,
      note: 'Simulated featured placement',
      createdAt: now(),
    });
    draft.promotions.unshift({
      id: uid('prom'),
      listingId,
      providerId: listing.providerId,
      kind: 'featured',
      amount: settings.featuredFee,
      status: 'active',
      startsAt: now(),
      endsAt: until,
      orderId,
    });
    return draft;
  });
  if (result.ok) {
    sendMail('order_paid', check.user.email, { orderId, until: until.slice(0, 10) });
    audit('promotion.purchased', 'listing', listingId, `Featured until ${until.slice(0, 10)}`);
  }
  return { ...result, orderId };
}

export function simulateFailedPayment({ planId, method }) {
  const check = guard('billing.manage');
  if (!check.ok) return check;
  const plan = get().plans.find((item) => item.id === planId);
  if (!plan) return { ok: false, reason: 'Plan not found.' };
  return update((draft) => {
    draft.orders.unshift({
      id: uid('ord'),
      userId: check.user.id,
      providerId: check.user.providerId,
      kind: 'plan',
      planId,
      listingId: null,
      description: `${plan.name} plan, monthly`,
      amount: plan.price,
      listAmount: plan.price,
      discount: 0,
      currency: 'GHS',
      couponCode: null,
      status: 'failed',
      method,
      reference: `ZUM-${String(method).toUpperCase()}-FAILED`,
      createdAt: now(),
      paidAt: null,
    });
    return draft;
  });
}

export function refundOrder(orderId) {
  const check = guard('billing.manage');
  if (!check.ok) return check;
  const order = get().orders.find((item) => item.id === orderId);
  if (!order) return { ok: false, reason: 'Order not found.' };
  if (order.status !== 'paid') return { ok: false, reason: 'Only paid orders can be refunded.' };
  return update((draft) => {
    const row = draft.orders.find((item) => item.id === orderId);
    row.status = 'refunded';
    row.refundedAt = now();
    draft.transactions.unshift({
      id: uid('txn'),
      orderId,
      userId: check.user.id,
      type: 'refund',
      amount: row.amount,
      currency: 'GHS',
      method: row.method,
      note: 'Mock refund',
      createdAt: now(),
    });
    return draft;
  });
}
