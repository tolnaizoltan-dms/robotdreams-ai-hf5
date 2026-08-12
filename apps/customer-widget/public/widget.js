// Plantbase chat-widget — minimális, függőség nélküli frontend.
(function () {
  'use strict';

  var launcher = document.getElementById('pb-launcher');
  var widget = document.getElementById('pb-widget');
  var closeBtn = document.getElementById('pb-close');
  var messages = document.getElementById('pb-messages');
  var form = document.getElementById('pb-form');
  var input = document.getElementById('pb-text');

  // Session csak a beszélgetés összefűzésére (nincs ügyfél-login).
  var sessionId = 'sess-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36);
  var greeted = false;

  function scrollDown() {
    messages.scrollTop = messages.scrollHeight;
  }

  function addBubble(text, kind) {
    var el = document.createElement('div');
    el.className = 'pb-msg pb-msg--' + kind;
    el.textContent = text;
    messages.appendChild(el);
    scrollDown();
    return el;
  }

  function addSystem(text) {
    var el = document.createElement('div');
    el.className = 'pb-msg pb-msg--system';
    el.innerHTML = '<span class="pb-badge">Emberi átadás</span><br>' + escapeHtml(text);
    messages.appendChild(el);
    scrollDown();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function addSources(container, sources) {
    if (!sources || !sources.length) return;
    var box = document.createElement('div');
    box.className = 'pb-sources';
    var title = document.createElement('div');
    title.className = 'pb-sources__title';
    title.textContent = 'Források';
    box.appendChild(title);
    sources.forEach(function (s) {
      var row = document.createElement('div');
      row.className = 'pb-source';
      var tag = document.createElement('span');
      tag.className = 'pb-source__tag' + (s.type === 'care' ? ' pb-source__tag--care' : '');
      tag.textContent = s.type === 'care' ? 'gondozás' : 'katalógus';
      var ref = document.createElement('span');
      ref.textContent = s.ref;
      row.appendChild(tag);
      row.appendChild(ref);
      box.appendChild(row);
    });
    container.appendChild(box);
    scrollDown();
  }

  function showTyping() {
    var el = document.createElement('div');
    el.className = 'pb-typing';
    el.id = 'pb-typing';
    el.textContent = 'Az asszisztens gépel…';
    messages.appendChild(el);
    scrollDown();
  }
  function hideTyping() {
    var el = document.getElementById('pb-typing');
    if (el) el.remove();
  }

  function openWidget() {
    widget.hidden = false;
    launcher.style.display = 'none';
    input.focus();
    if (!greeted) {
      greeted = true;
      addBubble(
        'Szia! 🌿 Segítek növényt választani a lakásodba és a gondozásban. Kérdezz bátran — például: „Sötét, észak-fekvésű nappaliba milyen, nehezen elpusztítható növényt ajánlasz?”',
        'bot'
      );
    }
  }
  function closeWidget() {
    widget.hidden = true;
    launcher.style.display = 'flex';
  }

  async function send(text) {
    addBubble(text, 'user');
    input.value = '';
    showTyping();
    try {
      var res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sessionId, message: text }),
      });
      var data = await res.json();
      hideTyping();

      if (!res.ok) {
        addBubble(data.error || 'Hiba történt. Próbáld újra.', 'bot');
        return;
      }

      if (data.escalated) {
        addSystem(data.answer);
        return;
      }

      var bubble = addBubble(data.answer, 'bot');
      addSources(bubble, data.sources);
    } catch (e) {
      hideTyping();
      addBubble('Nem sikerült elérni a szervert. Fut a backend?', 'bot');
    }
  }

  launcher.addEventListener('click', openWidget);
  closeBtn.addEventListener('click', closeWidget);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (text) send(text);
  });
})();
