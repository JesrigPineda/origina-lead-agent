const state = {
  conversationId: null,
  lastDecision: null,
  recognition: null,
  speechSupported: false,
};

const els = {
  contactId: document.querySelector("#contact-id"),
  chatChannel: document.querySelector("#chat-channel"),
  messageInput: document.querySelector("#message-input"),
  sendMessage: document.querySelector("#send-message"),
  loadTrace: document.querySelector("#load-trace"),
  startVoice: document.querySelector("#start-voice"),
  stopVoice: document.querySelector("#stop-voice"),
  voiceTranscript: document.querySelector("#voice-transcript"),
  speakReplies: document.querySelector("#speak-replies"),
  uiStatus: document.querySelector("#ui-status"),
  conversationId: document.querySelector("#conversation-id"),
  leadStatusBadge: document.querySelector("#lead-status-badge"),
  interestBadge: document.querySelector("#interest-badge"),
  intentValue: document.querySelector("#intent-value"),
  productValue: document.querySelector("#product-value"),
  amountValue: document.querySelector("#amount-value"),
  incomeValue: document.querySelector("#income-value"),
  objectionValue: document.querySelector("#objection-value"),
  handoffValue: document.querySelector("#handoff-value"),
  decisionJson: document.querySelector("#decision-json"),
  messages: document.querySelector("#messages"),
  eventLog: document.querySelector("#event-log"),
  speechSupport: document.querySelector("#speech-support"),
  modelPill: document.querySelector("#model-pill"),
};

const setStatus = (text) => {
  els.uiStatus.textContent = text;
};

const formatJson = (value) => JSON.stringify(value, null, 2);

const escapeHtml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const renderMessages = (messages) => {
  if (!messages.length) {
    els.messages.innerHTML = '<div class="empty-state">Todavía no hay mensajes en esta conversación.</div>';
    return;
  }

  els.messages.innerHTML = messages
    .map(
      (message) => `
        <article class="message ${message.role}">
          <div class="message-meta">${escapeHtml(message.role)} · ${new Date(message.createdAt).toLocaleTimeString()}</div>
          <div>${escapeHtml(message.content)}</div>
        </article>
      `,
    )
    .join("");
};

const renderEvents = (events) => {
  if (!events.length) {
    els.eventLog.innerHTML = '<div class="empty-state">Sin eventos todavía.</div>';
    return;
  }

  els.eventLog.innerHTML = events
    .slice(-12)
    .reverse()
    .map(
      (event) => `
        <article class="event-item">
          <strong>${escapeHtml(event.eventType)}</strong>
          <div class="message-meta">${new Date(event.createdAt).toLocaleString()}</div>
          <pre>${escapeHtml(formatJson(event.payload))}</pre>
        </article>
      `,
    )
    .join("");
};

const renderLead = (lead, decision) => {
  els.leadStatusBadge.textContent = lead?.status ?? "No lead";
  els.interestBadge.textContent = lead?.interestLevel ?? "N/A";
  els.intentValue.textContent = lead?.intent ?? "-";
  els.productValue.textContent = lead?.productInterest ?? "-";
  els.amountValue.textContent = lead?.requestedAmount ?? "-";
  els.incomeValue.textContent = lead?.monthlyIncome ?? "-";
  els.objectionValue.textContent = lead?.objection ?? "-";
  els.handoffValue.textContent = lead?.handoffRequired ? "Sí" : "No";
  els.decisionJson.textContent = decision ? formatJson(decision) : "Sin actividad todavía.";
};

const speakReply = (text) => {
  if (!els.speakReplies.checked || !("speechSynthesis" in window)) {
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "es-MX";
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
};

const loadTrace = async () => {
  if (!state.conversationId) {
    setStatus("Todavía no hay conversación activa.");
    return;
  }

  setStatus("Cargando trace...");
  const response = await fetch(`/api/conversations/${encodeURIComponent(state.conversationId)}`);
  if (!response.ok) {
    setStatus("No se pudo cargar la conversación.");
    return;
  }

  const payload = await response.json();
  renderMessages(payload.messages ?? []);
  renderEvents(payload.events ?? []);
  setStatus("Trace actualizado.");
};

const applyTurnResult = async (payload, assistantText, lead, decision, conversationId) => {
  state.conversationId = conversationId;
  state.lastDecision = decision;
  els.conversationId.textContent = conversationId;
  renderLead(lead, decision);
  await loadTrace();
  if (assistantText) {
    speakReply(assistantText);
  }
  setStatus(payload);
};

const sendChatMessage = async () => {
  const contactId = els.contactId.value.trim();
  const message = els.messageInput.value.trim();
  const channel = els.chatChannel.value;

  if (!contactId || !message) {
    setStatus("Completa contacto y mensaje.");
    return;
  }

  setStatus("Enviando mensaje...");

  let response;
  if (channel === "webhook") {
    response = await fetch("/webhooks/whatsapp/inbound", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        from: contactId,
        text: message,
      }),
    });
  } else {
    response = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channel: "api",
        contactId,
        message,
      }),
    });
  }

  if (!response.ok) {
    const errorText = await response.text();
    setStatus(`Error enviando mensaje: ${errorText}`);
    return;
  }

  const body = await response.json();
  const assistantText = body.outboundMessage?.text ?? body.response?.assistantMessage ?? "";
  const decision = body.decision ?? body.response;
  const lead = body.lead;
  const conversationId = body.conversationId;

  await applyTurnResult("Mensaje procesado.", assistantText, lead, decision, conversationId);
  els.messageInput.value = "";
};

const sendVoiceTurn = async (transcript) => {
  const contactId = els.contactId.value.trim();
  if (!contactId || !transcript.trim()) {
    setStatus("Se requiere contacto y transcripción.");
    return;
  }

  setStatus("Procesando turno de voz...");

  const response = await fetch("/api/voice/simulate-turn", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contactId,
      transcript,
      audioCodec: "browser/web-speech",
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    setStatus(`Error en voz: ${errorText}`);
    return;
  }

  const body = await response.json();
  await applyTurnResult(
    "Turno de voz procesado.",
    body.agent?.replyText ?? "",
    body.lead ?? null,
    body.agent?.decision ?? null,
    body.conversationId,
  );
};

const loadLeadFromConversation = async () => {
  if (!state.conversationId) {
    return;
  }

  const response = await fetch(`/api/conversations/${encodeURIComponent(state.conversationId)}`);
  if (!response.ok) {
    return;
  }

  const payload = await response.json();
  const assistantMessages = payload.messages?.filter((message) => message.role === "assistant") ?? [];
  const latestAssistant = assistantMessages.at(-1);
  if (latestAssistant && state.lastDecision) {
    const leadsResponse = await fetch("/api/leads");
    if (leadsResponse.ok) {
      const leadPayload = await leadsResponse.json();
      const lead = (leadPayload.items ?? []).find((item) => item.conversationId === state.conversationId);
      renderLead(lead ?? null, state.lastDecision);
    }
  }
};

const setupSpeechRecognition = () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    els.speechSupport.textContent = "No soportado";
    els.startVoice.disabled = true;
    els.stopVoice.disabled = true;
    setStatus("Tu navegador no soporta Web Speech API. Usa Chrome o Edge.");
    return;
  }

  state.speechSupported = true;
  els.speechSupport.textContent = "Browser mic";

  const recognition = new SpeechRecognition();
  recognition.lang = "es-MX";
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onstart = () => {
    els.startVoice.disabled = true;
    els.stopVoice.disabled = false;
    setStatus("Escuchando...");
  };

  recognition.onend = () => {
    els.startVoice.disabled = false;
    els.stopVoice.disabled = true;
  };

  recognition.onerror = (event) => {
    setStatus(`Error de reconocimiento: ${event.error}`);
  };

  recognition.onresult = async (event) => {
    const transcript = Array.from(event.results)
      .map((result) => result[0]?.transcript ?? "")
      .join(" ")
      .trim();

    els.voiceTranscript.value = transcript;

    const lastResult = event.results[event.results.length - 1];
    if (lastResult?.isFinal && transcript) {
      await sendVoiceTurn(transcript);
    }
  };

  state.recognition = recognition;
};

els.sendMessage.addEventListener("click", async () => {
  try {
    await sendChatMessage();
  } catch (error) {
    setStatus(`Fallo enviando mensaje: ${error instanceof Error ? error.message : String(error)}`);
  }
});

els.loadTrace.addEventListener("click", async () => {
  try {
    await loadTrace();
    await loadLeadFromConversation();
  } catch (error) {
    setStatus(`Fallo cargando trace: ${error instanceof Error ? error.message : String(error)}`);
  }
});

els.startVoice.addEventListener("click", () => {
  if (!state.recognition) {
    setStatus("Speech recognition no disponible.");
    return;
  }

  els.voiceTranscript.value = "";
  state.recognition.start();
});

els.stopVoice.addEventListener("click", () => {
  state.recognition?.stop();
  setStatus("Captura detenida.");
});

document.addEventListener("DOMContentLoaded", () => {
  renderMessages([]);
  renderEvents([]);
  setupSpeechRecognition();
  fetch("/api/demo/config")
    .then((response) => response.json())
    .then((config) => {
      els.modelPill.textContent = `${config.llmProvider} · ${config.llmModel}`;
    })
    .catch(() => {
      els.modelPill.textContent = "No disponible";
    });
});
