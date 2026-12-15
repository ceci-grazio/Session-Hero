document.addEventListener("DOMContentLoaded", () => {
    // 0. Disattiva il ripristino automatico dello scroll del browser
    if ("scrollRestoration" in history) {
        history.scrollRestoration = "manual";
    }

    // 1. Chiusura messaggi flash
    document.addEventListener("click", (e) => {
        if (e.target.classList.contains("close-alert")) {
            e.target.closest(".alert")?.remove();
        }
    });

    // 2. Inizializza tutti i componenti dinamici della Dashboard
    initDashboardInteractive();

    // 3. Mappa Sedi Unimore (Leaflet)
    const mapContainer = document.getElementById("unimoreMap");
    if (mapContainer && typeof L !== "undefined") {
        initUnimoreMap(mapContainer);
    }
});

function initDashboardInteractive() {
    // Flatpickr (date in formato GG/MM/AAAA mantenendo YYYY-MM-DD per Flask)
    if (typeof flatpickr !== "undefined") {
        document.querySelectorAll('input[type="date"]').forEach((el) => {
            if (!el._flatpickr) {
                flatpickr(el, {
                    locale: "it",
                    dateFormat: "Y-m-d",
                    altInput: true,
                    altFormat: "d/m/Y",
                    allowInput: true
                });
            }
        });
    }

    // Filtri lista appelli (Tutti / Solo Selezionati)
    const filterButtons = document.querySelectorAll(".btn-filter");
    const examCards = document.querySelectorAll(".exam-card");
    const activeFilterBtn = document.querySelector(".btn-filter.active");
    const currentFilterMode = activeFilterBtn ? activeFilterBtn.dataset.filter : "all";

    const applyFilter = (mode) => {
        document.querySelectorAll(".exam-card").forEach((card) => {
            const isSelected = card.dataset.selected === "true";
            card.style.display = (mode === "selected" && !isSelected) ? "none" : "flex";
        });
    };
    applyFilter(currentFilterMode);

    filterButtons.forEach((btn) => {
        btn.onclick = () => {
            filterButtons.forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            applyFilter(btn.dataset.filter);
        };
    });

    // Carosello per Materia (frecce ◀ ▶) + Anteprima live pagine
    const savedCarouselState = JSON.parse(sessionStorage.getItem("subjectCarouselIndex") || "{}");

    examCards.forEach((card) => {
        const subjectName = card.dataset.subject;
        const slides = card.querySelectorAll(".exam-slide");
        const prevBtn = card.querySelector(".prev-exam-btn");
        const nextBtn = card.querySelector(".next-exam-btn");
        const indicator = card.querySelector(".carousel-indicator");

        if (slides.length > 0) {
            let currentIndex = parseInt(card.dataset.activeIndex || "0", 10);

            if (subjectName && savedCarouselState[subjectName] !== undefined) {
                const storedIdx = parseInt(savedCarouselState[subjectName], 10);
                if (storedIdx >= 0 && storedIdx < slides.length) {
                    currentIndex = storedIdx;
                }
            }

            const showSlide = (idx) => {
                currentIndex = (idx + slides.length) % slides.length;
                slides.forEach((slide, i) => {
                    const isCurrent = i === currentIndex;
                    slide.style.display = isCurrent ? "flex" : "none";
                    slide.classList.toggle("active", isCurrent);
                });

                if (indicator) {
                    indicator.textContent = `Appello ${currentIndex + 1} di ${slides.length}`;
                }

                const activeSlide = slides[currentIndex];
                if (activeSlide) {
                    card.classList.toggle("has-conflict", activeSlide.dataset.examConflict === "true");
                }

                if (subjectName) {
                    savedCarouselState[subjectName] = currentIndex;
                    sessionStorage.setItem("subjectCarouselIndex", JSON.stringify(savedCarouselState));
                }
            };

            showSlide(currentIndex);

            if (prevBtn) prevBtn.onclick = () => showSlide(currentIndex - 1);
            if (nextBtn) nextBtn.onclick = () => showSlide(currentIndex + 1);
        }

        // Anteprima live barra avanzamento studio
        card.querySelectorAll(".exam-slide").forEach((slide) => {
            const studiedInput = slide.querySelector(".studied-input");
            const totalInput = slide.querySelector(".total-input");
            const barFill = slide.querySelector(".progress-bar-fill");
            const pctLabel = slide.querySelector(".pct-label");

            if (studiedInput && totalInput && barFill && pctLabel) {
                const updatePreview = () => {
                    const total = Math.max(1, parseInt(totalInput.value, 10) || 1);
                    const studied = Math.min(total, Math.max(0, parseInt(studiedInput.value, 10) || 0));
                    const pct = Math.round((studied / total) * 100);
                    barFill.style.width = `${pct}%`;
                    pctLabel.textContent = `${pct}% (${studied}/${total} pag.)`;
                };
                studiedInput.oninput = updatePreview;
                totalInput.oninput = updatePreview;
            }
        });
    });

    // Intercetta i form delle card (Seleziona / Aggiorna) e degli Impegni via fetch() per ZERO scatti
    const ajaxForms = document.querySelectorAll(".exam-card form, #commitmentForm, .commitment-list form");
    ajaxForms.forEach((form) => {
        form.onsubmit = async (e) => {
            e.preventDefault();

            const isCommitmentAdd = form.id === "commitmentForm";
            const submitBtn = form.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.style.opacity = "0.7";
            }

            try {
                const response = await fetch(form.action, {
                    method: "POST",
                    body: new FormData(form)
                });

                const htmlText = await response.text();
                const doc = new DOMParser().parseFromString(htmlText, "text/html");

                // 1. Aggiorna i KPI in alto
                const newKpi = doc.querySelector(".kpi-grid");
                const oldKpi = document.querySelector(".kpi-grid");
                if (newKpi && oldKpi) oldKpi.innerHTML = newKpi.innerHTML;

                // 2. Aggiorna o rimuovi il banner conflitti senza spostare la vista
                const newConflict = doc.querySelector(".conflict-banner");
                const oldConflict = document.querySelector(".conflict-banner");
                if (newConflict && oldConflict) {
                    oldConflict.className = newConflict.className;
                    oldConflict.innerHTML = newConflict.innerHTML;
                } else if (newConflict && !oldConflict) {
                    const deadlinePanel = document.getElementById("deadlinePanel");
                    deadlinePanel?.parentNode.insertBefore(newConflict, deadlinePanel);
                } else if (!newConflict && oldConflict) {
                    oldConflict.remove();
                }

                // 3. Aggiorna i dati JSON, la lista appelli e la lista impegni
                const newJson = doc.getElementById("calendarEventsData");
                const oldJson = document.getElementById("calendarEventsData");
                if (newJson && oldJson) oldJson.textContent = newJson.textContent;

                const newExamList = doc.getElementById("examList");
                const oldExamList = document.getElementById("examList");
                if (newExamList && oldExamList) oldExamList.innerHTML = newExamList.innerHTML;

                const newCommitmentList = doc.querySelector(".commitment-list");
                const oldCommitmentList = document.querySelector(".commitment-list");
                if (newCommitmentList && oldCommitmentList) {
                    oldCommitmentList.innerHTML = newCommitmentList.innerHTML;
                }

                // 4. Se abbiamo aggiunto un impegno, svuota i campi del form
                if (isCommitmentAdd) {
                    form.reset();
                    const dateInput = form.querySelector('input[type="date"]');
                    if (dateInput && dateInput._flatpickr) {
                        dateInput._flatpickr.clear();
                    }
                }

                // 5. Se l'URL di risposta ha ?check_notify=1, forziamo il controllo notifica
                const shouldForceNotify = response.url.includes("check_notify=1");

                // 6. Re-inizializza carosello, Flatpickr, calendario, notifiche e listener sul nuovo DOM
                initDashboardInteractive(shouldForceNotify);
            } catch (err) {
                console.error("Errore aggiornamento asincrono, ricarico:", err);
                form.submit();
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.style.opacity = "1";
                }
            }
        };
    });

    // Calendario Unificato & Scadenze Esse3
    const calendarDataEl = document.getElementById("calendarEventsData");
    if (calendarDataEl) {
        let rawData = { exams: [], commitments: [] };
        try {
            rawData = JSON.parse(calendarDataEl.textContent);
        } catch (err) {
            console.error("Errore parsing dati calendario:", err);
        }

        const forceNotifyFromAjax = arguments[0] === true;
        initUnifiedCalendar(rawData);
        initEsse3Deadlines(rawData.exams, forceNotifyFromAjax);
    }
}

/* ==========================================================================
   CALENDARIO UNIFICATO
   ========================================================================== */
function initUnifiedCalendar(data) {
    const daysGrid = document.getElementById("calendarDays");
    const monthLabel = document.getElementById("currentMonthLabel");
    const prevBtn = document.getElementById("prevMonth");
    const nextBtn = document.getElementById("nextMonth");
    const selectedDayTitle = document.getElementById("selectedDayTitle");
    const selectedDayEvents = document.getElementById("selectedDayEvents");

    if (!daysGrid || !monthLabel) return;

    // Conserva il mese che stavi visualizzando se già aperto
    let currentViewDate = window._calendarCurrentDate || null;
    if (!currentViewDate) {
        if (data.exams && data.exams.length > 0) {
            const [y, m] = data.exams[0].date.split("-").map(Number);
            currentViewDate = new Date(y, m - 1, 1);
        } else {
            const now = new Date();
            currentViewDate = new Date(now.getFullYear(), now.getMonth(), 1);
        }
    }

    let activeDateStr = window._calendarActiveDay || null;

    const formatItalianDate = (isoStr) => {
        const [y, m, d] = isoStr.split("-");
        return `${d}/${m}/${y}`;
    };

    const getEventsForDate = (isoStr) => {
        const events = [];

        data.exams.forEach((exam) => {
            if (exam.date === isoStr) {
                events.push({
                    type: "exam",
                    title: exam.title,
                    time: exam.time,
                    location: exam.location,
                    cfu: exam.cfu,
                    isSelected: exam.is_selected,
                    isConflict: exam.is_conflict,
                    subjectClass: exam.subject_class || "subject-0"
                });
            }
            if (exam.is_selected && exam.deadline === isoStr) {
                events.push({
                    type: "deadline",
                    title: `Scadenza Esse3: ${exam.title}`,
                    examDate: formatItalianDate(exam.date)
                });
            }
        });

        data.commitments.forEach((item) => {
            if (item.date === isoStr) {
                events.push({
                    type: "personal",
                    title: item.title,
                    time: item.time,
                    category: item.category
                });
            }
        });

        return events;
    };

    const renderDayDetails = (isoStr) => {
        activeDateStr = isoStr;
        window._calendarActiveDay = isoStr;
        selectedDayTitle.textContent = `Dettagli del ${formatItalianDate(isoStr)}`;
        const events = getEventsForDate(isoStr);

        if (events.length === 0) {
            selectedDayEvents.innerHTML = `<p class="empty-state">Nessun appello, scadenza o impegno in questa data.</p>`;
            return;
        }

        selectedDayEvents.innerHTML = events.map((ev) => {
            if (ev.type === "exam") {
                const statusText = ev.isConflict
                    ? "⚠️ Conflitto (< 48h o doppio appello)"
                    : ev.isSelected
                        ? "✓ Appello selezionato"
                        : "Appello disponibile (non ancora selezionato)";
                return `
                    <div class="day-detail-card ${ev.isConflict ? "conflict" : ""}">
                        <strong>🎓 ${ev.title}</strong> (${ev.cfu} CFU)<br>
                        <small>🕒 Ore ${ev.time} • 📍 ${ev.location}</small><br>
                        <small><em>${statusText}</em></small>
                    </div>
                `;
            }
            if (ev.type === "deadline") {
                return `
                    <div class="day-detail-card deadline">
                        <strong>📝 ${ev.title}</strong><br>
                        <small>Ultimo giorno utile per iscriversi su Esse3 all'appello del ${ev.examDate}.</small>
                    </div>
                `;
            }
            return `
                <div class="day-detail-card">
                    <strong>📌 ${ev.title}</strong> (${ev.category})<br>
                    <small>🕒 ${ev.time}</small>
                </div>
            `;
        }).join("");
    };

    const renderMonth = () => {
        window._calendarCurrentDate = currentViewDate;
        const year = currentViewDate.getFullYear();
        const month = currentViewDate.getMonth();

        monthLabel.textContent = currentViewDate.toLocaleDateString("it-IT", {
            month: "long",
            year: "numeric"
        });

        daysGrid.innerHTML = "";

        const firstDayWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        for (let i = 0; i < firstDayWeekday; i++) {
            const emptyCell = document.createElement("div");
            emptyCell.className = "calendar-day empty";
            daysGrid.appendChild(emptyCell);
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const mm = String(month + 1).padStart(2, "0");
            const dd = String(day).padStart(2, "0");
            const isoStr = `${year}-${mm}-${dd}`;
            const dayEvents = getEventsForDate(isoStr);

            const cell = document.createElement("div");
            cell.className = "calendar-day";
            if (activeDateStr === isoStr) cell.classList.add("active-day");

            const numSpan = document.createElement("span");
            numSpan.className = "day-number";
            numSpan.textContent = day;
            cell.appendChild(numSpan);

            dayEvents.forEach((ev) => {
                const pill = document.createElement("div");
                if (ev.type === "exam") {
                    pill.className = `cal-pill ${ev.subjectClass}`;
                    if (ev.isSelected) pill.classList.add("is-selected");
                    if (ev.isConflict) pill.classList.add("has-conflict");
                    pill.textContent = `${ev.time} ${ev.title}`;
                    pill.title = `${ev.title} (${ev.time})`;
                } else if (ev.type === "deadline") {
                    pill.className = "cal-pill pill-deadline";
                    pill.textContent = `📝 ${ev.title}`;
                    pill.title = ev.title;
                } else {
                    pill.className = "cal-pill pill-personal";
                    pill.textContent = `📌 ${ev.title}`;
                    pill.title = `${ev.title} (${ev.time})`;
                }
                cell.appendChild(pill);
            });

            cell.addEventListener("click", () => {
                document.querySelectorAll(".calendar-day").forEach((c) => c.classList.remove("active-day"));
                cell.classList.add("active-day");
                renderDayDetails(isoStr);
            });

            daysGrid.appendChild(cell);
        }

        if (activeDateStr) {
            renderDayDetails(activeDateStr);
        }
    };

    if (prevBtn) {
        prevBtn.onclick = () => {
            currentViewDate = new Date(currentViewDate.getFullYear(), currentViewDate.getMonth() - 1, 1);
            renderMonth();
        };
    }

    if (nextBtn) {
        nextBtn.onclick = () => {
            currentViewDate = new Date(currentViewDate.getFullYear(), currentViewDate.getMonth() + 1, 1);
            renderMonth();
        };
    }

    renderMonth();
}

/* ==========================================================================
   PROMEMORIA & NOTIFICHE BROWSER SCADENZE ESSE3 (FINESTRA 0 - 2 GIORNI)
   ========================================================================== */
function initEsse3Deadlines(exams, forceFromAjax = false) {
    const listContainer = document.getElementById("registrationDeadlinesList");
    const notifyBtn = document.getElementById("enableNotificationsBtn");
    if (!listContainer) return;

    const urlParams = new URLSearchParams(window.location.search);
    const shouldCheckNow = forceFromAjax || urlParams.get("check_notify") === "1";

    if (urlParams.get("check_notify") === "1" && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname);
    }

    const selectedWithDeadline = (exams || []).filter((e) => e.is_selected && e.deadline);

    if (selectedWithDeadline.length === 0) {
        listContainer.innerHTML = `<p class="empty-state">Seleziona almeno un appello per monitorare le scadenze di iscrizione su Esse3.</p>`;
        if (notifyBtn && "Notification" in window && Notification.permission === "granted") {
            notifyBtn.textContent = "🔔 Notifiche Attive";
        }
        return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    const urgentAlerts = [];

    listContainer.innerHTML = selectedWithDeadline.map((exam) => {
        const [y, m, d] = exam.deadline.split("-").map(Number);
        const deadlineDate = new Date(y, m - 1, d);
        const diffDays = Math.round((deadlineDate - today) / (1000 * 60 * 60 * 24));

        const formattedDate = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
        let statusClass = "";
        let statusMsg = `Mancano ${diffDays} giorni alla scadenza`;

        if (diffDays < 0) {
            statusClass = "expired";
            statusMsg = "⛔ Iscrizione scaduta!";
        } else if (diffDays >= 0 && diffDays <= 2) {
            statusClass = "urgent";
            statusMsg = diffDays === 0
                ? "🔥 Scade OGGI su Esse3!"
                : `⚠️ Promemoria (-${diffDays}g): iscriviti subito su Esse3!`;

            const whenLabel = diffDays === 0 ? "OGGI" : diffDays === 1 ? "DOMANI" : "tra 2 giorni";
            urgentAlerts.push(`${exam.title} (scade ${whenLabel}, ${formattedDate})`);
        }

        return `
            <div class="deadline-item ${statusClass}">
                <strong>${exam.title}</strong>
                <span>Scadenza Esse3: <strong>${formattedDate}</strong></span>
                <small>${statusMsg}</small>
            </div>
        `;
    }).join("");

    const showInAppToast = (msg) => {
        const existing = document.getElementById("liveNotifyToast");
        if (existing) existing.remove();

        const toast = document.createElement("div");
        toast.id = "liveNotifyToast";
        toast.style.cssText = `
            position: fixed; bottom: 24px; right: 24px; z-index: 9999;
            background: #1e1b4b; color: #ffffff; padding: 16px 20px;
            border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.3);
            border-left: 5px solid #f59e0b; max-width: 360px; font-family: inherit;
        `;
        toast.innerHTML = `
            <div style="font-weight:700; margin-bottom:4px;">🔔 Promemoria Scadenza Esse3</div>
            <div style="font-size:0.9rem; line-height:1.4;">${msg}</div>
        `;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 7000);
    };

    const triggerBrowserNotifications = (forceDemo = false) => {
        if (urgentAlerts.length === 0) return;

        const storageKey = `notified_esse3_${todayKey}_${urgentAlerts.join("_")}`;
        if (!forceDemo && localStorage.getItem(storageKey)) {
            return;
        }
        localStorage.setItem(storageKey, "1");

        const messageBody = urgentAlerts.join(" | ");

        if ("Notification" in window && Notification.permission === "granted") {
            const notif = new Notification("Session Hero Unimore — Scadenza Esse3", {
                body: messageBody
            });
            notif.onclick = () => window.focus();
        }
        showInAppToast(messageBody);
    };

    if (urgentAlerts.length > 0) {
        triggerBrowserNotifications(shouldCheckNow);
    }

    if (notifyBtn && "Notification" in window) {
        if (Notification.permission === "granted") {
            notifyBtn.textContent = "🔔 Notifiche Attive";
        }

        notifyBtn.onclick = async () => {
            const perm = await Notification.requestPermission();
            if (perm === "granted") {
                notifyBtn.textContent = "🔔 Notifiche Attive";
                triggerBrowserNotifications(true);
            } else {
                alert("Hai bloccato le notifiche per questo sito. Riattivale dall'icona accanto all'indirizzo URL.");
            }
        };
    }
}

/* ==========================================================================
   MAPPA INTERATTIVA SEDI UNIMORE (LEAFLET)
   ========================================================================== */
async function initUnimoreMap(mapContainer) {
    const apiUrl = mapContainer.dataset.apiUrl;
    const cardsList = document.getElementById("locationCardsList");
    const resetBtn = document.getElementById("resetMapBtn");

    const campusCenter = [44.6306, 10.9467];
    const map = L.map("unimoreMap").setView(campusCenter, 15);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);

    resetBtn?.addEventListener("click", () => {
        map.setView(campusCenter, 15);
    });

    try {
        const res = await fetch(apiUrl);
        const data = await res.json();
        const markers = {};

        const venuesMap = {};
        (data.exams || []).forEach((exam) => {
            if (!venuesMap[exam.campus]) {
                venuesMap[exam.campus] = {
                    campus: exam.campus,
                    address: exam.address,
                    lat: exam.lat,
                    lng: exam.lng,
                    exams: []
                };
            }
            venuesMap[exam.campus].exams.push(exam);
        });

        const venues = Object.values(venuesMap);
        venues.forEach((v, idx) => {
            const marker = L.marker([v.lat, v.lng]).addTo(map);
            const selectedCount = v.exams.filter((e) => e.is_selected).length;
            marker.bindPopup(`
                <strong>🏛️ ${v.campus}</strong><br>
                ${v.address}<br>
                <small>${v.exams.length} appelli totali (${selectedCount} selezionati)</small>
            `);
            markers[`venue-${idx}`] = marker;
        });

        if (cardsList) {
            cardsList.innerHTML = venues.map((v, idx) => {
                const hasSelected = v.exams.some((e) => e.is_selected);
                const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(v.address)}`;
                const examsHtml = v.exams.map((e) =>
                    `<li>${e.is_selected ? "✓ " : ""}${e.subject} (${e.date})</li>`
                ).join("");

                return `
                    <div class="location-card ${hasSelected ? "selected-venue" : ""}">
                        <strong>🏛️ ${v.campus}</strong>
                        <small>${v.address}</small>
                        <ul style="margin-left:1.1rem; font-size:0.8rem; color:#475569;">${examsHtml}</ul>
                        <div class="location-actions">
                            <button type="button" class="btn-outline btn-sm focus-marker-btn" data-key="venue-${idx}" data-lat="${v.lat}" data-lng="${v.lng}">Mostra</button>
                            <a href="${gmapsUrl}" target="_blank" rel="noopener" class="btn-primary btn-sm" style="text-decoration:none;">Indicazioni</a>
                        </div>
                    </div>
                `;
            }).join("");

            cardsList.querySelectorAll(".focus-marker-btn").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const lat = parseFloat(btn.dataset.lat);
                    const lng = parseFloat(btn.dataset.lng);
                    const key = btn.dataset.key;
                    map.setView([lat, lng], 16);
                    markers[key]?.openPopup();
                });
            });
        }
    } catch (err) {
        console.error("Errore caricamento dati mappa:", err);
        if (cardsList) {
            cardsList.innerHTML = `<p class="empty-state">Impossibile caricare le sedi al momento.</p>`;
        }
    }
}