/* ============================================
   HOME EXTRAS — Beca Modal, LiveChat & Mobile Video
   ============================================ */
'use strict';

// ─── BECA MODAL LOGIC ───────────────────────────────
function openBecaModal() {
	const modal = document.getElementById('publicBecaModal');
	if (!modal) return;
	modal.classList.add('active');
	document.body.style.overflow = 'hidden';
}

function closeBecaModal() {
	const modal = document.getElementById('publicBecaModal');
	if (!modal) return;
	modal.classList.remove('active');
	document.body.style.overflow = '';
	const form = document.getElementById('becaForm');
	if (form) form.reset();
	const alertBox = document.getElementById('articulo7Alert');
	if (alertBox) alertBox.style.display = 'none';
	document.querySelectorAll('.becaShiftCb').forEach(cb => { cb.disabled = false; });
}

function checkArticulo7() {
	const ageInput = document.getElementById('becaInputAge');
	const hs = document.getElementById('becaInputHS').value;
	const alertBox = document.getElementById('articulo7Alert');
	if (!ageInput || !alertBox) return;

	if (hs === '0') {
		ageInput.min = '25';
		alertBox.style.display = 'block';
	} else {
		ageInput.min = '17';
		alertBox.style.display = 'none';
	}
}

function checkShifts() {
	const cbs = document.querySelectorAll('.becaShiftCb');
	let checkedCount = 0;
	cbs.forEach(cb => { if (cb.checked) checkedCount++; });
	cbs.forEach(cb => {
		if (!cb.checked) cb.disabled = checkedCount >= 2;
	});
}

async function submitBeca(e) {
	e.preventDefault();
	const checkedShifts = Array.from(document.querySelectorAll('.becaShiftCb'))
		.filter(cb => cb.checked)
		.map(cb => cb.value);

	if (checkedShifts.length === 0) {
		showToast('Por favor seleccione al menos un turno de preferencia.', true);
		return;
	}

	const btn = document.getElementById('becaSubmitBtn');
	btn.disabled = true;
	btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Enviando...';

	const payload = {
		first_name: document.getElementById('becaInputFirstName').value.trim(),
		last_name: document.getElementById('becaInputLastName').value.trim(),
		reason: document.getElementById('becaInputReason').value.trim(),
		email: document.getElementById('becaInputEmail').value.trim(),
		phone: document.getElementById('becaInputPhone').value.trim(),
		age: parseInt(document.getElementById('becaInputAge').value, 10),
		high_school_finished: document.getElementById('becaInputHS').value === '1',
		preferred_shifts: checkedShifts.join(', '),
	};

	try {
		const res = await fetch('/api/scholarships', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload),
		});
		const data = await res.json();
		if (data.ok) {
			showToast('¡Solicitud enviada con éxito! Te responderemos pronto.');
			closeBecaModal();
		} else {
			showToast('Error al enviar solicitud: ' + (data.error || 'Desconocido'), true);
		}
	} catch (err) {
		showToast('Error de conexión. Intente nuevamente.', true);
	} finally {
		btn.disabled = false;
		btn.innerHTML = 'Enviar Solicitud de Beca';
	}
}

document.addEventListener('keydown', (e) => {
	if (e.key === 'Escape') {
		document.querySelectorAll('.diplom-modal-overlay.active').forEach((m) => {
			m.classList.remove('active');
			document.body.style.overflow = '';
		});
	}
});

function showToast(message, isError = false) {
	const toast = document.getElementById('customToast');
	const toastMessage = document.getElementById('customToastMessage');
	if (!toast || !toastMessage) return;
	toastMessage.textContent = message;
	toast.style.backgroundColor = isError ? '#ef4444' : '#22c55e';
	toast.style.visibility = 'visible';
	toast.style.opacity = '1';
	toast.style.bottom = 'max(3rem, env(safe-area-inset-bottom, 0px))';
	setTimeout(() => {
		toast.style.opacity = '0';
		toast.style.bottom = '1.5rem';
		setTimeout(() => { toast.style.visibility = 'hidden'; }, 500);
	}, 3000);
}

// ─── WhatsApp Visibility, Desktop Hero BG & Video Autoplay Observer ───
document.addEventListener('DOMContentLoaded', () => {
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	// Cargar video de fondo del Hero solo en desktop y sin reduced-motion
	const bgVideo = document.querySelector('.hero-bg-video');
	if (bgVideo && window.matchMedia('(min-width: 769px)').matches && !reducedMotion) {
		const webmSrc = bgVideo.getAttribute('data-src-webm');
		const mp4Src = bgVideo.getAttribute('data-src-mp4');
		if (webmSrc) {
			const s1 = document.createElement('source');
			s1.src = webmSrc;
			s1.type = 'video/webm';
			bgVideo.appendChild(s1);
		}
		if (mp4Src) {
			const s2 = document.createElement('source');
			s2.src = mp4Src;
			s2.type = 'video/mp4';
			bgVideo.appendChild(s2);
		}
		bgVideo.autoplay = true;
		bgVideo.load();
		bgVideo.play().catch(() => {});
	}

	const whatsappBtn = document.querySelector('.whatsapp-float');
	const heroSection = document.getElementById('inicio');
	if (whatsappBtn && heroSection) {
		const heroObserver = new IntersectionObserver((entries) => {
			entries.forEach((entry) => {
				whatsappBtn.classList.toggle('whatsapp-hidden', entry.isIntersecting);
			});
		}, { threshold: 0.1 });
		heroObserver.observe(heroSection);
	}

	// Pausar videos autoplay fuera de viewport (sin forzar play en videos manuales)
	const autoplayVideos = document.querySelectorAll('video[autoplay]');
	if (autoplayVideos.length > 0 && !reducedMotion) {
		const videoObserver = new IntersectionObserver((entries) => {
			entries.forEach((entry) => {
				if (entry.isIntersecting) {
					entry.target.play().catch(() => {});
				} else {
					entry.target.pause();
				}
			});
		}, { threshold: 0.1 });
		autoplayVideos.forEach((video) => videoObserver.observe(video));
	}

	initPromoCarousel();
});

// ─── PROMO VIDEO SERIES CAROUSEL (1 item at a time) ───
function initPromoCarousel() {
	const root = document.getElementById('promoCarousel');
	if (!root) return;

	const track = root.querySelector('.promo-carousel-track');
	const slides = Array.from(root.querySelectorAll('.promo-carousel-slide'));
	const prevBtn = root.querySelector('[data-direction="previous"]');
	const nextBtn = root.querySelector('[data-direction="next"]');
	const markersNav = root.querySelector('.promo-carousel-markers');
	const statusEl = root.querySelector('.promo-carousel-status');
	if (!track || slides.length <= 1) return;

	const markerBtns = [];
	if (markersNav) {
		markersNav.innerHTML = '';
		slides.forEach((slide, idx) => {
			const btn = document.createElement('button');
			btn.type = 'button';
			btn.setAttribute('aria-label', slide.dataset.markerName || ('Ir al video ' + (idx + 1)));
			btn.addEventListener('click', () => goToIndex(idx));
			markersNav.appendChild(btn);
			markerBtns.push(btn);
		});
	}

	let activeIdx = 0;
	let settledIdx = 0;
	let pendingTarget = null;
	let settleTimer = null;
	let rafId = 0;

	function findNearestIndex() {
		const center = track.scrollLeft + track.clientWidth / 2;
		let bestIdx = 0;
		let minDist = Infinity;
		slides.forEach((slide, idx) => {
			const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
			const dist = Math.abs(slideCenter - center);
			if (dist < minDist) {
				minDist = dist;
				bestIdx = idx;
			}
		});
		return bestIdx;
	}

	function setActiveMarker(idx) {
		activeIdx = idx;
		slides.forEach((slide, i) => {
			slide.classList.toggle('is-active', i === idx);
		});
		markerBtns.forEach((btn, i) => {
			if (i === idx) btn.setAttribute('aria-current', 'true');
			else btn.removeAttribute('aria-current');
		});
	}

	function pauseInactiveVideos(currentIdx) {
		slides.forEach((slide, i) => {
			if (i === currentIdx) return;
			const vid = slide.querySelector('video');
			if (vid && !vid.paused) vid.pause();
		});
	}

	function goToIndex(targetIdx) {
		const count = slides.length;
		const normalized = ((targetIdx % count) + count) % count;
		const targetSlide = slides[normalized];
		if (!targetSlide) return;

		pendingTarget = normalized;
		setActiveMarker(normalized);
		pauseInactiveVideos(normalized);

		const targetLeft = targetSlide.offsetLeft - (track.clientWidth - targetSlide.offsetWidth) / 2;
		track.scrollTo({ left: Math.max(0, targetLeft) });

		clearTimeout(settleTimer);
		settleTimer = setTimeout(() => handleSettle(true), 450);
	}

	function handleSettle(announce) {
		clearTimeout(settleTimer);
		const idx = pendingTarget !== null ? pendingTarget : findNearestIndex();
		const changed = idx !== settledIdx;
		pendingTarget = null;
		settledIdx = idx;
		setActiveMarker(idx);
		pauseInactiveVideos(idx);
		if (announce && changed && statusEl) {
			statusEl.textContent = 'Video ' + (idx + 1) + ' de ' + slides.length;
		}
	}

	if (prevBtn) {
		prevBtn.addEventListener('click', () => {
			const base = pendingTarget !== null ? pendingTarget : findNearestIndex();
			goToIndex(base - 1);
		});
	}
	if (nextBtn) {
		nextBtn.addEventListener('click', () => {
			const base = pendingTarget !== null ? pendingTarget : findNearestIndex();
			goToIndex(base + 1);
		});
	}

	slides.forEach((slide, idx) => {
		slide.addEventListener('click', () => {
			if (!slide.classList.contains('is-active')) {
				goToIndex(idx);
			}
		});
		const vid = slide.querySelector('video');
		if (vid) {
			vid.addEventListener('play', () => pauseInactiveVideos(idx));
		}
	});

	track.addEventListener('scroll', () => {
		if (pendingTarget === null && !rafId) {
			rafId = requestAnimationFrame(() => {
				rafId = 0;
				if (pendingTarget === null) {
					setActiveMarker(findNearestIndex());
				}
			});
		}
		if (!('onscrollend' in window)) {
			clearTimeout(settleTimer);
			settleTimer = setTimeout(() => handleSettle(true), 120);
		}
	}, { passive: true });

	if ('onscrollend' in window) {
		track.addEventListener('scrollend', () => handleSettle(true));
	}

	setActiveMarker(0);
}

// ─── LIVE CHAT ESCALATION SCRIPT ───
(function () {
	var liveSessionKey = sessionStorage.getItem('incuyo_lc_key') || null;
	var liveSessionId = sessionStorage.getItem('incuyo_lc_id') || null;
	var liveStatus = sessionStorage.getItem('incuyo_lc_status') || null;
	var lastMsgId = 0;
	var pollInterval = null;

	var humanBtn = document.getElementById('aiChatHumanBtn');
	var inputArea = document.getElementById('aiChatInputArea');
	var waitingArea = document.getElementById('aiChatWaitingArea');
	var humanInputArea = document.getElementById('aiChatHumanInputArea');
	var humanInput = document.getElementById('aiChatHumanInput');
	var humanSend = document.getElementById('aiChatHumanSend');
	var messagesEl = document.getElementById('aiChatMessages');

	if (liveSessionKey && liveStatus && liveStatus !== 'closed') {
		document.addEventListener('DOMContentLoaded', function () { setTimeout(restoreLiveChatState, 300); });
	}

	if (humanBtn) {
		humanBtn.addEventListener('click', async function () {
			if (humanBtn.disabled) return;
			humanBtn.disabled = true;
			humanBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Conectando...';
			var history = [];
			document.querySelectorAll('#aiChatMessages .ai-chat-msg').forEach(function (el) {
				var isBot = el.classList.contains('ai-chat-msg--bot');
				var bubble = el.querySelector('.ai-chat-msg-bubble');
				if (bubble && !el.classList.contains('ai-chat-msg--system')) {
					history.push({ role: isBot ? 'assistant' : 'user', content: bubble.innerText || '' });
				}
			});
			try {
				var res = await fetch('/api/chat/request-human', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ history: history, visitorKey: liveSessionKey }),
				});
				var data = await res.json();
				if (!data.ok) throw new Error(data.error || 'Error');
				liveSessionKey = data.sessionKey;
				liveSessionId = data.sessionId;
				liveStatus = data.status;
				sessionStorage.setItem('incuyo_lc_key', liveSessionKey);
				sessionStorage.setItem('incuyo_lc_id', liveSessionId);
				sessionStorage.setItem('incuyo_lc_status', liveStatus);
				appendSystemMsg('&#x1F64B; Solicitud enviada. Un asesor se comunicará con vos pronto.');
				enterWaitingMode();
				startPolling();
			} catch (err) {
				humanBtn.disabled = false;
				humanBtn.innerHTML = '<i class="fas fa-user-headset"></i> Charlar con una persona';
				appendSystemMsg('&#x274C; No se pudo conectar. Escribínos por WhatsApp al +54 9 261 627-1658');
			}
		});
	}

	if (humanSend) humanSend.addEventListener('click', sendHumanMessage);
	if (humanInput) {
		humanInput.addEventListener('keydown', function (e) {
			if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendHumanMessage(); }
		});
	}

	async function sendHumanMessage() {
		if (!humanInput || !liveSessionKey) return;
		var content = humanInput.value.trim();
		if (!content) return;
		humanInput.value = '';
		appendUserMsg(content);
		try {
			await fetch('/api/chat/session/' + liveSessionKey + '/send', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ content: content }),
			});
		} catch (err) { console.error('[LiveChat] send error:', err); }
	}

	function startPolling() {
		if (pollInterval) clearInterval(pollInterval);
		pollInterval = setInterval(pollMessages, 5000);
		pollMessages();
	}

	async function pollMessages() {
		if (!liveSessionKey) return;
		try {
			var res = await fetch('/api/chat/session/' + liveSessionKey + '/messages?since=' + lastMsgId);
			var data = await res.json();
			if (data.expired || data.status === 'closed') { handleSessionClosed(); return; }
			(data.messages || []).forEach(function (msg) {
				if (msg.id > lastMsgId) lastMsgId = msg.id;
				if (msg.role === 'admin') appendAdminMsg(msg.content, data.adminName);
			});
			if (data.status === 'active') {
				if (liveStatus !== 'active') {
					liveStatus = 'active';
					sessionStorage.setItem('incuyo_lc_status', 'active');
				}
				enterActiveMode(data.adminName);
			}
		} catch (err) { console.error('[LiveChat] poll error:', err); }
	}

	function enterWaitingMode() {
		if (inputArea) inputArea.style.display = 'none';
		if (waitingArea) waitingArea.style.display = 'flex';
		if (humanInputArea) humanInputArea.style.display = 'none';
	}

	function enterActiveMode(adminName) {
		if (waitingArea) waitingArea.style.display = 'none';
		if (humanInputArea) humanInputArea.style.display = 'block';
		if (inputArea) inputArea.style.display = 'none';

		var exists = false;
		document.querySelectorAll('.ai-chat-msg--system').forEach(function (el) {
			if (el.innerText.includes('se conectó y está listo')) exists = true;
		});
		if (!exists) {
			appendSystemMsg('&#x2705; ' + (adminName || 'Un asesor') + ' se conectó y está listo para ayudarte.');
		}

		var sub = document.querySelector('.ai-chat-subtitle');
		if (sub) sub.textContent = 'Asesor en línea · ' + (adminName || 'Asesor');
	}

	function handleSessionClosed() {
		if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
		liveStatus = 'closed';
		sessionStorage.setItem('incuyo_lc_status', 'closed');
		sessionStorage.removeItem('incuyo_lc_key');
		sessionStorage.removeItem('incuyo_lc_id');
		if (waitingArea) waitingArea.style.display = 'none';
		if (humanInputArea) humanInputArea.style.display = 'none';
		if (inputArea) {
			inputArea.style.display = 'block';
			var btn = document.getElementById('aiChatHumanBtn');
			if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-user-headset"></i> Charlar con una persona'; }
		}
		appendSystemMsg('&#x1F512; La sesión fue cerrada. Para más ayuda, escribínos por WhatsApp.');
		var sub = document.querySelector('.ai-chat-subtitle');
		if (sub) sub.textContent = 'Respondido por IA · SpiderWeb';
	}

	function restoreLiveChatState() {
		if (liveStatus === 'waiting') {
			enterWaitingMode();
			startPolling();
		} else if (liveStatus === 'active') {
			enterActiveMode('Asesor');
			startPolling();
		}
	}

	function appendUserMsg(t) {
		var d = document.createElement('div');
		d.className = 'ai-chat-msg ai-chat-msg--user';
		d.innerHTML = '<div class="ai-chat-msg-bubble">' + esc(t) + '</div>';
		app(d);
	}

	function appendAdminMsg(t, n) {
		var d = document.createElement('div');
		d.className = 'ai-chat-msg ai-chat-msg--bot ai-chat-msg--admin';
		d.innerHTML = '<div class="ai-chat-msg-bubble"><strong>&#x1F468;&#x200D;&#x1F4BC; ' + esc(n || 'Asesor') + ':</strong><br>' + esc(t) + '</div>';
		app(d);
	}

	function appendSystemMsg(t) {
		var d = document.createElement('div');
		d.className = 'ai-chat-msg ai-chat-msg--system';
		d.innerHTML = '<div class="ai-chat-msg-bubble ai-chat-msg-bubble--system">' + t + '</div>';
		app(d);
	}

	function app(el) {
		if (messagesEl) { messagesEl.appendChild(el); messagesEl.scrollTop = messagesEl.scrollHeight; }
	}

	function esc(s) {
		return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
	}

	var chatOpenBtn = document.getElementById('aiChatBtn');
	if (chatOpenBtn) {
		chatOpenBtn.addEventListener('click', function () {
			if (liveSessionKey && liveStatus && liveStatus !== 'closed' && !pollInterval) {
				startPolling();
				if (liveStatus === 'waiting') enterWaitingMode();
				else if (liveStatus === 'active') {
					if (waitingArea) waitingArea.style.display = 'none';
					if (humanInputArea) humanInputArea.style.display = 'block';
					if (inputArea) inputArea.style.display = 'none';
				}
			}
		});
	}

	var closeBtn = document.getElementById('aiChatClose');
	if (closeBtn) {
		closeBtn.addEventListener('click', function () {
			if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
		});
	}
})();
