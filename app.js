/* ==========================================================================
   Territorios del presente. En la isla urbana — Motor Cartográfico v2
   Escenario 1920x1080 sin scroll · Superficie ↕ Estrato · Cuaderno & Atlas
   ========================================================================== */

(() => {
  const stage = document.getElementById("stage");
  const salas = Array.from(document.querySelectorAll(".sala"));
  const rielEscala = document.getElementById("riel-escala");
  const escalaNodos = Array.from(document.querySelectorAll(".escala-nodo"));

  const barraProgreso = document.getElementById("barra-progreso");
  const contadorGlobal = document.getElementById("contador-global");
  const btnPrev = document.getElementById("btn-prev");
  const btnNext = document.getElementById("btn-next");
  const btnCapaGlobal = document.getElementById("btn-capa-global");
  const btnAtlas = document.getElementById("btn-atlas");
  const btnCuaderno = document.getElementById("btn-cuaderno");
  const btnFull = document.getElementById("btn-full");
  const cuadernoCount = document.getElementById("cuaderno-count");

  const modalAtlas = document.getElementById("modal-atlas");
  const atlasLista = document.getElementById("atlas-lista");
  const cerrarAtlas = document.getElementById("cerrar-atlas");

  const cajonCuaderno = document.getElementById("cajon-cuaderno");
  const cuadernoItems = document.getElementById("cuaderno-items");
  const cerrarCuaderno = document.getElementById("cerrar-cuaderno");

  const modalLightbox = document.getElementById("modal-lightbox");
  const lightboxTitulo = document.getElementById("lightbox-titulo");
  const lightboxBody = document.getElementById("lightbox-body");
  const cerrarLightbox = document.getElementById("cerrar-lightbox");

  // Construir secuencia plana de pasos: (salaIdx, estratoBool)
  const pasos = [];
  salas.forEach((sala, idx) => {
    pasos.push({ salaIdx: idx, estrato: false });
    if (sala.dataset.hasEstrato === "1") {
      pasos.push({ salaIdx: idx, estrato: true });
    }
  });

  let pasoActual = 0;
  const cuadernoMap = new Map();

  // ========================================================================
  // 1. Escalado fijo 1920x1080 sin scroll
  // ========================================================================
  function ajustarEscala() {
    const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    stage.style.transform = `scale(${scale})`;
  }
  window.addEventListener("resize", ajustarEscala);
  ajustarEscala();

  // ========================================================================
  // 2. Tipografía cinética (.k-texto)
  // ========================================================================
  document.querySelectorAll(".k-texto").forEach((el) => {
    let idx = 0;
    const recorrer = (nodo) => {
      if (nodo.nodeType === Node.TEXT_NODE) {
        const txt = nodo.textContent;
        if (!txt.trim()) return;
        const frag = document.createDocumentFragment();
        txt.split(/(\s+)/).forEach((tok) => {
          if (/^\s+$/.test(tok)) {
            frag.appendChild(document.createTextNode(tok));
          } else if (tok.length) {
            const w = document.createElement("span");
            w.className = "k-wrap";
            const t = document.createElement("span");
            t.className = "k-token";
            t.style.transitionDelay = `${Math.min(idx * 45, 420)}ms`;
            t.textContent = tok;
            w.appendChild(t);
            frag.appendChild(w);
            idx += 1;
          }
        });
        nodo.parentNode.replaceChild(frag, nodo);
      } else if (nodo.nodeType === Node.ELEMENT_NODE) {
        Array.from(nodo.childNodes).forEach(recorrer);
      }
    };
    recorrer(el);
  });

  // ========================================================================
  // 3. Atlas de Estaciones [I]
  // ========================================================================
  salas.forEach((sala, idx) => {
    const item = document.createElement("div");
    item.className = "atlas-item";
    item.dataset.salaIdx = String(idx);
    const tieneEstrato = sala.dataset.hasEstrato === "1" ? "Superficie + Estrato" : "Sala única";
    item.innerHTML = `
      <span class="atlas-cota">${sala.dataset.cota}</span>
      <div>
        <div class="atlas-tit">${sala.dataset.titulo}</div>
        <div class="atlas-meta">${sala.dataset.sub}</div>
      </div>
      <span class="atlas-meta" style="color: var(--cienaga);">${tieneEstrato}</span>
    `;
    item.addEventListener("click", () => {
      modalAtlas.classList.remove("abierto");
      btnAtlas.classList.remove("activo");
      irASala(idx, false);
    });
    atlasLista.appendChild(item);
  });

  const atlasItems = Array.from(atlasLista.querySelectorAll(".atlas-item"));

  // ========================================================================
  // 4. Sincronización de videos de la capa visible
  // ========================================================================
  function sincronizarVideos() {
    const { salaIdx, estrato } = pasos[pasoActual];
    salas.forEach((sala, idx) => {
      sala.querySelectorAll("video.sala-video").forEach((vid) => {
        const enCapaEstrato = Boolean(vid.closest(".capa-estrato"));
        const enCapaSuperficie = Boolean(vid.closest(".capa-superficie"));
        const visible =
          idx === salaIdx &&
          ((enCapaEstrato && estrato) || (enCapaSuperficie && !estrato) || (!enCapaEstrato && !enCapaSuperficie));
        const btnToggle = vid.closest(".visor-sala")?.querySelector('[data-vid-action="toggle"]');
        if (visible) {
          vid.currentTime = 0;
          const p = vid.play();
          if (p && typeof p.catch === "function") p.catch(() => {});
          if (btnToggle) btnToggle.textContent = "⏸ Pausa";
        } else {
          vid.pause();
        }
      });
    });
  }

  // Controles de Visor de Sala
  document.querySelectorAll("[data-vid-action]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const visor = btn.closest(".visor-sala");
      const vid = visor?.querySelector("video");
      if (!vid) return;
      const act = btn.dataset.vidAction;
      if (act === "toggle") {
        if (vid.paused) {
          vid.play().catch(() => {});
          btn.textContent = "⏸ Pausa";
        } else {
          vid.pause();
          btn.textContent = "▶ Play";
        }
      } else if (act === "replay") {
        vid.currentTime = 0;
        vid.play().catch(() => {});
        const tb = visor.querySelector('[data-vid-action="toggle"]');
        if (tb) tb.textContent = "⏸ Pausa";
      } else if (act === "zoom") {
        abrirLightbox("video", vid.getAttribute("src"), visor.querySelector(".visor-titulo")?.textContent || "Proyección");
      }
    });
  });

  // Zoom en láminas de FigCraft y VectorCraft
  document.querySelectorAll("[data-zoom-img]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      abrirLightbox("img", el.dataset.zoomImg, el.dataset.zoomTitle || "Artefacto");
    });
  });

  // ========================================================================
  // 5. Pestañas interactivas (Papel y Vidrio)
  // ========================================================================
  document.querySelectorAll("[data-tabs]").forEach((barra) => {
    const grupo = barra.dataset.tabs;
    const botones = Array.from(barra.querySelectorAll("[data-tab]"));
    botones.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const objetivo = btn.dataset.tab;
        botones.forEach((b) => b.classList.toggle("activo", b === btn));
        const raiz = barra.closest(".pliego-archivo") || barra.closest(".monolito") || barra.closest(".sala");
        raiz.querySelectorAll(`[data-panel^="${grupo}:"]`).forEach((p) => {
          p.classList.toggle("activo", p.dataset.panel === `${grupo}:${objetivo}`);
        });
      });
    });
  });

  // ========================================================================
  // 6. Cuaderno de Territorios (Coleccionable)
  // ========================================================================
  function renderCuaderno() {
    cuadernoCount.textContent = String(cuadernoMap.size);
    if (cuadernoMap.size === 0) {
      cuadernoItems.innerHTML = `<p style="font-family: var(--f-mono); font-size: 12px; color: var(--tinta-suave); border: 1px dashed rgba(23,22,20,0.3); padding: 16px;">Aún no has anotado conceptos. Pulsa «+ Anotar» en cualquier estación o selecciona una novela en el Corpus.</p>`;
      return;
    }
    const entradas = Array.from(cuadernoMap.entries()).slice(-6);
    cuadernoItems.innerHTML = entradas
      .map(
        ([k, v]) => `
        <div class="cuaderno-entrada">
          <div>
            <strong>${k}</strong>
            <small>${v}</small>
          </div>
          <span style="font-family: var(--f-mono); font-size: 11px; color: var(--cienaga); font-weight: 700;">✓</span>
        </div>`
      )
      .join("");
  }
  renderCuaderno();

  document.querySelectorAll("[data-concepto]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const titulo = el.dataset.concepto;
      const nota = el.dataset.nota || "";
      if (cuadernoMap.has(titulo)) {
        cuadernoMap.delete(titulo);
        if (el.classList.contains("btn-anotar")) {
          el.classList.remove("anotado");
          el.textContent = "+ Anotar";
        }
      } else {
        cuadernoMap.set(titulo, nota);
        if (el.classList.contains("btn-anotar")) {
          el.classList.add("anotado");
          el.textContent = "✓ Anotado";
        }
      }
      renderCuaderno();
    });
  });

  // ========================================================================
  // 7. Navegación entre Pasos y Capas (Superficie ↕ Estrato)
  // ========================================================================
  function aplicarEstado(nuevoPaso) {
    pasoActual = Math.max(0, Math.min(pasos.length - 1, nuevoPaso));
    const { salaIdx, estrato } = pasos[pasoActual];
    const salaActiva = salas[salaIdx];

    salas.forEach((s, i) => {
      s.classList.toggle("activa", i === salaIdx);
      if (i === salaIdx) {
        s.classList.toggle("en-estrato", estrato);
        s.querySelectorAll(".selector-capa .btn-capa").forEach((b) => {
          const esEst = b.dataset.setCapa === "estrato";
          b.classList.toggle("activo", esEst === estrato);
        });
      } else {
        s.classList.remove("en-estrato");
      }
    });

    // Actualizar riel cartográfico de escala
    rielEscala.classList.toggle("oculto", salaIdx === 0);
    const esc = estrato ? "subsuelo" : salaActiva.dataset.escala;
    escalaNodos.forEach((n) => n.classList.toggle("activo", n.dataset.escala === esc));

    // Pie y progreso
    contadorGlobal.textContent = `${String(pasoActual + 1).padStart(2, "0")} / ${String(pasos.length).padStart(2, "0")}`;
    barraProgreso.style.transform = `scaleX(${(pasoActual + 1) / pasos.length})`;

    const tieneEstrato = salaActiva.dataset.hasEstrato === "1";
    btnCapaGlobal.style.opacity = tieneEstrato ? "1" : "0.4";
    btnCapaGlobal.classList.toggle("activo", estrato);
    btnCapaGlobal.innerHTML = estrato ? `<kbd>E</kbd> Superficie` : `<kbd>E</kbd> Estrato`;

    atlasItems.forEach((it, i) => it.classList.toggle("actual", i === salaIdx));

    sincronizarVideos();
    history.replaceState(null, "", `#${salaActiva.dataset.cota.toLowerCase().replace(".", "-")}${estrato ? "-estrato" : ""}`);
  }

  function irASala(salaIdx, estrato = false) {
    const idx = pasos.findIndex((p) => p.salaIdx === salaIdx && p.estrato === estrato);
    if (idx !== -1) aplicarEstado(idx);
    else {
      const fallback = pasos.findIndex((p) => p.salaIdx === salaIdx);
      if (fallback !== -1) aplicarEstado(fallback);
    }
  }

  function alternarCapaActual() {
    const { salaIdx, estrato } = pasos[pasoActual];
    if (salas[salaIdx].dataset.hasEstrato !== "1") return;
    irASala(salaIdx, !estrato);
  }

  // Botones internos [data-set-capa]
  document.querySelectorAll("[data-set-capa]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const sala = btn.closest(".sala");
      const sIdx = salas.indexOf(sala);
      if (sIdx !== -1) irASala(sIdx, btn.dataset.setCapa === "estrato");
    });
  });

  btnPrev.addEventListener("click", () => aplicarEstado(pasoActual - 1));
  btnNext.addEventListener("click", () => aplicarEstado(pasoActual + 1));
  btnCapaGlobal.addEventListener("click", alternarCapaActual);

  btnAtlas.addEventListener("click", () => {
    const ab = modalAtlas.classList.toggle("abierto");
    btnAtlas.classList.toggle("activo", ab);
  });
  cerrarAtlas.addEventListener("click", () => {
    modalAtlas.classList.remove("abierto");
    btnAtlas.classList.remove("activo");
  });

  btnCuaderno.addEventListener("click", () => {
    const ab = cajonCuaderno.classList.toggle("abierto");
    btnCuaderno.classList.toggle("activo", ab);
  });
  cerrarCuaderno.addEventListener("click", () => {
    cajonCuaderno.classList.remove("abierto");
    btnCuaderno.classList.remove("activo");
  });

  function abrirLightbox(tipo, src, titulo) {
    lightboxTitulo.textContent = titulo;
    lightboxBody.innerHTML =
      tipo === "video"
        ? `<video src="${src}" controls autoplay loop playsinline></video>`
        : `<img src="${src}" alt="${titulo}" />`;
    modalLightbox.classList.add("abierto");
  }
  function cerrarLb() {
    modalLightbox.classList.remove("abierto");
    lightboxBody.innerHTML = "";
  }
  cerrarLightbox.addEventListener("click", cerrarLb);

  btnFull.addEventListener("click", () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });

  // Teclado PPT
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      cerrarLb();
      modalAtlas.classList.remove("abierto");
      btnAtlas.classList.remove("activo");
      cajonCuaderno.classList.remove("abierto");
      btnCuaderno.classList.remove("activo");
      return;
    }
    if (modalLightbox.classList.contains("abierto") || modalAtlas.classList.contains("abierto")) return;

    if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
      e.preventDefault();
      aplicarEstado(pasoActual + 1);
    } else if (e.key === "ArrowLeft" || e.key === "PageUp" || e.key === "Backspace") {
      e.preventDefault();
      aplicarEstado(pasoActual - 1);
    } else if (e.key === "ArrowDown" || e.key.toLowerCase() === "e") {
      e.preventDefault();
      alternarCapaActual();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const { salaIdx, estrato } = pasos[pasoActual];
      if (estrato) irASala(salaIdx, false);
    } else if (e.key.toLowerCase() === "i") {
      btnAtlas.click();
    } else if (e.key.toLowerCase() === "c") {
      btnCuaderno.click();
    } else if (e.key.toLowerCase() === "f") {
      btnFull.click();
    } else if (e.key === "Home") {
      aplicarEstado(0);
    } else if (e.key === "End") {
      aplicarEstado(pasos.length - 1);
    }
  });

  // Inicio (con deep-link por hash: #ii-1 o #ii-1-estrato)
  const hashMatch = location.hash.match(/^#([a-z0-9]+(?:-[a-z0-9]+)?)(-estrato)?$/i);
  let inicio = 0;
  if (hashMatch) {
    const cotaBuscada = hashMatch[1].replace("-", ".").toUpperCase();
    const quiereEstrato = Boolean(hashMatch[2]);
    const salaIdx = salas.findIndex((s) => s.dataset.cota.toUpperCase() === cotaBuscada);
    if (salaIdx !== -1) {
      const pasoIdx = pasos.findIndex((p) => p.salaIdx === salaIdx && p.estrato === (quiereEstrato && salas[salaIdx].dataset.hasEstrato === "1"));
      if (pasoIdx !== -1) inicio = pasoIdx;
    }
  }
  aplicarEstado(inicio);
})();
