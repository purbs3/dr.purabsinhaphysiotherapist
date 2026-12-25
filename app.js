(function () {
  'use strict';

  const state = {
    data: null,
    selectedCategory: 'All',
    serviceSearch: ''
  };

  function el(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildWaUrl(waNumber, message) {
    const cleanNum = String(waNumber || '917644865116').replace(/\D/g, '');
    return `https://wa.me/${cleanNum}?text=${encodeURIComponent(message)}`;
  }

  function showToast(msg) {
    const t = el('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2100);
  }

  function openModal(html) {
    el('modal-content').innerHTML = html;
    el('modal-backdrop').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    el('modal-backdrop').classList.remove('open');
    document.body.style.overflow = '';
  }

  // Mobile drawer
  function openDrawer() {
    el('drawer-backdrop')?.classList.add('open');
    el('mobile-drawer')?.classList.add('open');
    el('menu-open')?.setAttribute('aria-expanded', 'true');
  }

  function closeDrawer() {
    el('drawer-backdrop')?.classList.remove('open');
    el('mobile-drawer')?.classList.remove('open');
    el('menu-open')?.setAttribute('aria-expanded', 'false');
  }

  el('menu-open')?.addEventListener('click', openDrawer);
  el('menu-close')?.addEventListener('click', closeDrawer);
  el('drawer-backdrop')?.addEventListener('click', closeDrawer);
  el('modal-close')?.addEventListener('click', closeModal);
  el('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target === el('modal-backdrop')) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      closeDrawer();
    }
  });

  // Highlight today's row in Contact hours table
  const hoursTable = el('contact-hours-table');
  if (hoursTable) {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const todayName = days[new Date().getDay()];
    hoursTable.querySelectorAll('tr[data-day]').forEach((tr) => {
      tr.classList.toggle('today', tr.getAttribute('data-day') === todayName);
    });
  }

  // Dynamically badge upcoming scheduled posts
  function updatePostTimeBadges() {
    document.querySelectorAll('article.post-card[data-post-date]').forEach((card) => {
      const dt = new Date(card.getAttribute('data-post-date')).getTime();
      const badge = card.querySelector('.post-badge');
      if (badge && !badge.classList.contains('offer') && dt > Date.now()) {
        badge.classList.add('upcoming');
        badge.textContent = 'Scheduled Today';
      }
    });
  }
  updatePostTimeBadges();

  // Booking form handler (progressive enhancement over static HTML forms)
  function wireBookingForms() {
    const todayIso = new Date().toISOString().split('T')[0];
    const params = new URLSearchParams(window.location.search);
    const serviceParam = params.get('service') || '';

    document.querySelectorAll('form[data-booking-form]').forEach((form) => {
      const suffix = form.getAttribute('data-booking-form');
      const dateInput = el(`bf-date-${suffix}`);
      if (dateInput && !dateInput.value) {
        dateInput.min = todayIso;
        dateInput.value = todayIso;
      }
      if (serviceParam && suffix === 'page') {
        const notes = el('bf-notes-page');
        if (notes && !notes.value) {
          notes.value = `Interested in: ${serviceParam}`;
        }
      }

      if (form.dataset.wired) return;
      form.dataset.wired = '1';

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = (el(`bf-name-${suffix}`)?.value || '').trim();
        const age = (el(`bf-age-${suffix}`)?.value || '').trim();
        const phone = (el(`bf-phone-${suffix}`)?.value || '').trim();
        const area = (el(`bf-area-${suffix}`)?.value || '').trim();
        const condition = (el(`bf-condition-${suffix}`)?.value || '').trim();
        const date = (el(`bf-date-${suffix}`)?.value || '').trim();
        const slot = (el(`bf-slot-${suffix}`)?.value || '').trim();
        const coupon = (el(`bf-coupon-${suffix}`)?.value || '').trim().toUpperCase();
        const notes = (el(`bf-notes-${suffix}`)?.value || '').trim();

        if (!name || !phone || !area) {
          showToast('Please enter Name, Phone & Locality');
          return;
        }

        const lines = [
          'Namaste Dr. Purab Sinha ji, I would like to book a Home Visit Physiotherapy session in Patna.',
          '',
          `Patient Name: ${name}${age ? ` (${age} yrs)` : ''}`,
          `Contact Number: ${phone}`,
          `Area / Locality: ${area}`,
          `Pain / Condition: ${condition}`,
          `Preferred Date: ${date || 'Flexible'}`,
          `Preferred Slot: ${slot}`
        ];
        if (coupon) lines.push(`Offer / Coupon: ${coupon}`);
        if (notes) lines.push(`Notes: ${notes}`);

        const msg = lines.join('\n');
        const waNumber = state.data?.business?.whatsappNumber || '917644865116';
        const waUrl = buildWaUrl(waNumber, msg);

        const prev = el(`bf-preview-${suffix}`);
        const waGo = el(`bf-wa-go-${suffix}`);
        const resBox = el(`bf-result-${suffix}`);
        const copyBtn = el(`bf-copy-${suffix}`);

        if (prev) prev.textContent = msg;
        if (waGo) waGo.href = waUrl;
        if (resBox) resBox.classList.add('show');
        if (copyBtn) {
          copyBtn.onclick = () => {
            navigator.clipboard?.writeText(msg).then(() => showToast('Booking message copied!'));
          };
        }

        window.open(waUrl, '_blank', 'noopener');
      });
    });
  }
  wireBookingForms();

  // Services filtering (works immediately on pre-rendered DOM cards!)
  function wireServiceFilters() {
    const searchInput = el('service-search');
    const chipRow = el('service-chips');
    const grid = el('all-services-grid');
    if (!grid) return;

    function applyFilter() {
      const q = state.serviceSearch;
      let visibleCount = 0;
      grid.querySelectorAll('[data-service-card]').forEach((card) => {
        const cat = card.getAttribute('data-cat') || '';
        const text = card.getAttribute('data-search') || '';
        const catMatch = state.selectedCategory === 'All' || cat === state.selectedCategory;
        const textMatch = !q || text.includes(q);
        const show = catMatch && textMatch;
        card.style.display = show ? '' : 'none';
        if (show) visibleCount++;
      });
      const emptyMsg = el('no-services-msg');
      if (emptyMsg) emptyMsg.style.display = visibleCount === 0 ? 'block' : 'none';
    }

    if (chipRow) {
      chipRow.querySelectorAll('.chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedCategory = btn.getAttribute('data-cat') || 'All';
          chipRow.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === btn));
          applyFilter();
        });
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.serviceSearch = e.target.value.trim().toLowerCase();
        applyFilter();
      });
    }
  }
  wireServiceFilters();

  // Gallery lightbox + image error handling
  function wireGalleryEvents() {
    const gallery = state.data?.gallery || [];
    const wrap = el('home-gallery');
    if (!wrap) return;

    wrap.querySelectorAll('.gallery-card img').forEach((img) => {
      img.addEventListener('error', () => {
        img.parentElement.style.display = 'none';
      }, { once: true });
    });

    wrap.querySelectorAll('.gallery-card').forEach((card) => {
      const handler = () => {
        const idx = Number(card.dataset.photoIdx);
        const img = card.querySelector('img');
        const photo = gallery[idx] || {
          url: img?.src || '',
          caption: img?.alt || 'Dr. Purab Sinha – Physiotherapist',
          category: 'Gallery'
        };
        if (!photo.url) return;
        openModal(`
          <img src="${escapeHtml(photo.url)}" alt="${escapeHtml(photo.caption)}" referrerpolicy="no-referrer" style="width:100%;border-radius:12px;margin-bottom:12px" />
          <div style="font-weight:700;color:var(--navy)">${escapeHtml(photo.caption)}</div>
          <div style="font-size:0.8rem;color:var(--text-muted)">${escapeHtml(photo.category)} • Dr. Purab Sinha – Physiotherapist</div>
        `);
      };
      card.onclick = handler;
      card.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handler();
        }
      };
    });

    const viewAllBtn = el('view-all-photos-btn');
    if (viewAllBtn) {
      const currentPhotos = gallery.length
        ? gallery
        : Array.from(wrap.querySelectorAll('.gallery-card img')).map((im) => ({ url: im.src, caption: im.alt }));
      viewAllBtn.textContent = `🖼️ View all photos (${currentPhotos.length})`;
      viewAllBtn.onclick = () => {
        openModal(`
          <h3 style="margin:0 0 14px;color:var(--navy)">Photo Gallery (${currentPhotos.length})</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px">
            ${currentPhotos.map((p) => `
              <figure style="margin:0">
                <img src="${escapeHtml(p.url)}" alt="${escapeHtml(p.caption)}" referrerpolicy="no-referrer" style="width:100%;aspect-ratio:4/5;object-fit:cover;object-position:center top;border-radius:10px;border:1px solid var(--border)" />
                <figcaption style="font-size:0.78rem;color:var(--text-muted);margin-top:5px">${escapeHtml(p.caption)}</figcaption>
              </figure>
            `).join('')}
          </div>
        `);
      };
    }
  }
  wireGalleryEvents();

  // Review carousel arrows
  const revTrack = el('home-reviews');
  if (revTrack) {
    el('rev-prev')?.addEventListener('click', () => revTrack.scrollBy({ left: -320, behavior: 'smooth' }));
    el('rev-next')?.addEventListener('click', () => revTrack.scrollBy({ left: 320, behavior: 'smooth' }));
  }

  // Post cards: safe image fallback + coupon copy + modal reader
  function wirePostEvents(root) {
    const scope = root || document;
    scope.querySelectorAll('img.post-media[data-fallback-title]').forEach((img) => {
      if (img.dataset.errWired) return;
      img.dataset.errWired = '1';
      img.addEventListener('error', function () {
        const banner = document.createElement('div');
        banner.className = 'post-visual-banner';
        banner.innerHTML = '<span style="font-size:0.72rem;font-weight:700;letter-spacing:0.08em;color:#5eead4">HOME VISIT PHYSIOTHERAPY</span>';
        const titleEl = document.createElement('strong');
        titleEl.style.fontSize = '1.05rem';
        titleEl.textContent = img.dataset.fallbackTitle || 'Clinic Update';
        banner.appendChild(titleEl);
        img.replaceWith(banner);
      }, { once: true });
    });

    scope.querySelectorAll('[data-copy-code]').forEach((btn) => {
      btn.onclick = () => {
        const code = btn.dataset.copyCode;
        navigator.clipboard?.writeText(code).then(() => showToast(`Coupon ${code} copied!`));
      };
    });

    scope.querySelectorAll('[data-open-post]').forEach((btn) => {
      btn.onclick = () => {
        const postId = btn.dataset.openPost;
        const post = state.data?.posts?.find((x) => x.id === postId);
        if (!post) {
          // Minimal fallback directly from DOM before JSON loads
          const card = btn.closest('article.post-card');
          if (!card) return;
          openModal(`
            <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:6px">${escapeHtml(card.querySelector('.post-date')?.textContent || '')}</div>
            <h3 style="margin:0 0 12px;color:var(--navy);font-size:1.25rem">${escapeHtml(card.querySelector('.post-title')?.textContent || '')}</h3>
            <div class="modal-body-text">${escapeHtml(card.querySelector('.post-excerpt')?.textContent || '')}</div>
          `);
          return;
        }
        const b = state.data.business;
        const waUrl = buildWaUrl(b.whatsappNumber, post.whatsappText || b.defaultWhatsappMessage);
        openModal(`
          <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:6px">${escapeHtml(post.displayDate)}</div>
          <h3 style="margin:0 0 12px;color:var(--navy);font-size:1.25rem;line-height:1.3">${escapeHtml(post.title)}</h3>
          ${post.image ? `<img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" referrerpolicy="no-referrer" style="width:100%;border-radius:12px;margin-bottom:14px;border:1px solid var(--border)" />` : ''}
          <div class="modal-body-text">${escapeHtml(post.summary)}</div>
          ${post.terms ? `<p style="font-size:0.78rem;color:var(--text-muted);background:var(--surface);padding:10px 12px;border-radius:8px;margin-top:14px"><strong>Terms:</strong> ${escapeHtml(post.terms)}</p>` : ''}
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
            <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener" class="btn btn-whatsapp">${escapeHtml(post.ctaLabel || 'Book on WhatsApp')}</a>
            ${post.searchUrl ? `<a href="${escapeHtml(post.searchUrl)}" target="_blank" rel="noopener" class="btn btn-outline">View on Google</a>` : ''}
          </div>
        `);
      };
    });
  }
  wirePostEvents(document);

  // Sync live data from /api/gbp (only updates DOM when live data is newer / returned)
  function buildLivePostCard(p, b) {
    const waUrl = buildWaUrl(b.whatsappNumber, p.whatsappText || b.defaultWhatsappMessage);
    const isOffer = p.type === 'OFFER';
    const dt = p.date ? new Date(p.date).getTime() : 0;
    const isUpcoming = dt > Date.now();
    const badgeClass = isOffer ? 'offer' : isUpcoming ? 'upcoming' : '';
    const badgeLabel = isUpcoming ? 'Scheduled Today' : (p.badge || 'Update');
    const visual = p.image
      ? `<img class="post-media" data-fallback-title="${escapeHtml(p.title)}" src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" referrerpolicy="no-referrer" loading="lazy" />`
      : isOffer
        ? `<div class="post-visual-banner offer-banner">
             <span style="font-size:0.72rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9">COMPLIMENTARY DIGITAL RECOVERY KIT</span>
             <strong style="font-size:1.1rem">Personalized Guide • 7-Day Tracker • Follow-up</strong>
             ${p.couponCode ? `
               <div class="coupon-row">
                 <span style="font-size:0.75rem">CODE:</span>
                 <span class="coupon-code">${escapeHtml(p.couponCode)}</span>
                 <button type="button" class="btn btn-white btn-sm" style="padding:4px 9px;font-size:0.74rem" data-copy-code="${escapeHtml(p.couponCode)}">Copy</button>
               </div>` : ''}
           </div>`
        : `<div class="post-visual-banner">
             <span style="font-size:0.72rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5eead4">${escapeHtml(badgeLabel)}</span>
             <strong style="font-size:1.05rem">Assessment-First Home Physiotherapy in Patna &amp; Danapur</strong>
           </div>`;
    return `
      <article class="post-card" data-post-id="${escapeHtml(p.id)}" data-post-date="${escapeHtml(p.date)}">
        <div class="post-body">
          <div class="post-meta">
            <span class="post-date">${escapeHtml(p.displayDate)}</span>
            <span class="post-badge ${badgeClass}">${escapeHtml(badgeLabel)}</span>
          </div>
          <h3 class="post-title">${escapeHtml(p.title)}</h3>
          <p class="post-excerpt">${escapeHtml(p.summary)}</p>
        </div>
        ${visual}
        <div class="post-footer">
          <button type="button" class="text-link" data-open-post="${escapeHtml(p.id)}">Read full post</button>
          <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">${escapeHtml(p.ctaLabel || 'Book on WhatsApp')}</a>
        </div>
      </article>
    `;
  }

  function hydrateLiveUpdates() {
    if (!state.data?.business) return;
    const b = state.data.business;
    const src = state.data.meta?.dataSource || 'seed';
    const isLive = src.includes('google-places-api') || src.includes('gbp-oauth') || src.includes('sheet-csv');

    // Sync badge text
    const syncText = el('sync-text');
    if (syncText) syncText.textContent = isLive ? 'Live Google Sync' : 'GBP Verified Profile';

    // Update rating & live JSON-LD aggregateRating if live API returned newer values
    if (isLive) {
      const score = Number(b.rating || 5).toFixed(1);
      if (el('rating-value')) el('rating-value').textContent = `${score} / 5`;
      if (el('rating-count')) el('rating-count').textContent = `Based on ${b.reviewCount}+ Google reviews`;
      if (el('rev-summary-score')) el('rev-summary-score').textContent = score;
      if (el('rev-summary-count')) el('rev-summary-count').textContent = `${b.reviewCount}+ reviews`;

      if (el('ribbon-hours')) el('ribbon-hours').textContent = b.hoursSummary;
      if (el('ribbon-phone')) el('ribbon-phone').textContent = `📞 ${b.phoneDisplay}`;
      if (el('glance-phone')) el('glance-phone').textContent = b.phoneDisplay;
      if (el('hero-call-btn')) el('hero-call-btn').textContent = `📞 Call ${b.phoneDisplay}`;

      if (el('home-reviews') && Array.isArray(state.data.reviews) && state.data.reviews.length) {
        el('home-reviews').innerHTML = state.data.reviews.map((r) => `
          <article class="review-card">
            <div class="review-top">
              <div class="review-avatar" aria-hidden="true">${escapeHtml((r.author || 'G').charAt(0).toUpperCase())}</div>
              <div>
                <div class="review-author">${escapeHtml(r.author)}</div>
                <div class="review-date">${escapeHtml(r.displayDate)}</div>
              </div>
              <span class="g-badge" style="margin-left:auto" aria-hidden="true">G</span>
            </div>
            <div class="review-stars">${'★'.repeat(Math.min(5, Math.max(1, r.rating || 5)))}</div>
            <p class="review-text">${escapeHtml(r.text)}</p>
            ${r.reply ? `<div class="review-reply"><strong>Owner reply:</strong> ${escapeHtml(r.reply)}</div>` : ''}
          </article>
        `).join('');
      }

      if (el('home-gallery') && Array.isArray(state.data.gallery) && state.data.gallery.length) {
        el('home-gallery').innerHTML = state.data.gallery.map((item, idx) => `
          <div class="gallery-card" data-photo-idx="${idx}" tabindex="0" role="button" aria-label="View ${escapeHtml(item.caption)}">
            <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.caption)}" referrerpolicy="no-referrer" loading="lazy" width="310" height="388" />
            <div class="gallery-caption">${escapeHtml(item.caption)}</div>
          </div>
        `).join('');
        wireGalleryEvents();
      }

      if ((src.includes('gbp-oauth') || src.includes('sheet-csv')) && Array.isArray(state.data.posts) && state.data.posts.length) {
        if (el('home-posts')) {
          el('home-posts').innerHTML = state.data.posts.slice(0, 4).map((p) => buildLivePostCard(p, b)).join('');
          wirePostEvents(el('home-posts'));
        }
        if (el('all-posts-grid')) {
          el('all-posts-grid').innerHTML = state.data.posts.map((p) => buildLivePostCard(p, b)).join('');
          wirePostEvents(el('all-posts-grid'));
        }
      }

      // Sync JSON-LD aggregateRating dynamically when Places API returns a newer count
      document.querySelectorAll('script[type="application/ld+json"]').forEach((sc) => {
        try {
          const obj = JSON.parse(sc.textContent);
          if (obj['@type'] === 'MedicalBusiness' && obj.aggregateRating) {
            obj.aggregateRating.ratingValue = score;
            obj.aggregateRating.reviewCount = String(b.reviewCount);
            sc.textContent = JSON.stringify(obj);
          }
        } catch (_) {}
      });
    }
  }

  async function loadData() {
    try {
      const res = await fetch('/api/gbp', { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const json = await res.json();
        if (json?.business?.name) {
          state.data = json;
          hydrateLiveUpdates();
          return;
        }
      }
    } catch (_) {}

    try {
      const fallback = await fetch('/data/gbp-data.json');
      if (fallback.ok) {
        state.data = await fallback.json();
        hydrateLiveUpdates();
      }
    } catch (_) {}
  }

  loadData();
})();
