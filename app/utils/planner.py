from datetime import datetime

def assign_subject_classes(exams): #questa funzione serve per assegnare le classi CSS alle materie -> un colore diverso ad ogni materia
    subjects = sorted({e.subject for e in exams}) #estraggo i nomi delle materie senza duplicati
    #sorted le ordina alfabeticamente così la stessa materia riceve sempre la stessa classe CSS ad ogni caricamento della pagina
    return {
        subject: f"subject-{idx % 5}" #assegno le classi css alle materie -> sarà poi css ad assegnargli i colori
        for idx, subject in enumerate(subjects)
    }

def analyze_exams(exams, reference_date=None):
    
    now = reference_date or datetime.now()
    selected_exams = [e for e in exams if e.is_selected]
    subject_classes = assign_subject_classes(exams)

    is_initial_overview = len(selected_exams) == 0 #se non hai ancora selezionato nessun appello -> is_initial_overview è true 
    target_exams = sorted(exams if is_initial_overview else selected_exams, key=lambda e: e.exam_date) #ordina gli appelli cronologicamente 

    conflicts = []
    conflicting_exam_ids = set()

    # Controllo doppioni della stessa materia (solo tra gli appelli selezionati)
    if not is_initial_overview: #va solo quando selezioni appelli
        seen_subjects = {}
        #se incontra due appelli selezionati della stessa materia, inserisce entrambi gli ID in conflicting_exam_ids e aggiunge un avviso con severity: 'danger'
        for exam in target_exams: #scorre gli appelli selezionati
            if exam.subject in seen_subjects: #materia già selezionata
                prev = seen_subjects[exam.subject] #recupera il primo appello che avevo già selezionato
                conflicting_exam_ids.update([prev.id, exam.id]) #aggiungo gli id a conflicting_exam_ids
                conflicts.append({ #Aggiunge alla lista conflicts un dizionario con tutti i dettagli dell'errore:
                    'type': 'duplicate_subject',
                    'severity': 'danger',
                    'exam_1': prev,
                    'exam_2': exam,
                    'hours_diff': round((exam.exam_date - prev.exam_date).total_seconds() / 3600, 1), #calcolo ore di distanza fra due appelli
                    'message': f"Hai selezionato due appelli per {exam.subject} ({prev.exam_date.strftime('%d/%m')} e {exam.exam_date.strftime('%d/%m')})."
                })
            else:
                seen_subjects[exam.subject] = exam

    # Controllo regola delle 48 ore tra appelli consecutivi
    for i in range(len(target_exams) - 1): #così mi fermo al penultimo indice
        exam_a = target_exams[i]
        exam_b = target_exams[i + 1]

        if is_initial_overview and exam_a.subject == exam_b.subject:
            continue
        #Quando non hai ancora selezionato nulla, se due appelli della stessa materia risultano consecutivi, continue salta all'iterazione successiva senza segnalarli come conflitto (i doppioni vengono gestiti solo quando sei tu a selezionarli).

        hours_diff = (exam_b.exam_date - exam_a.exam_date).total_seconds() / 3600 #calcolo distanza tra due esami

        if 0 <= hours_diff < 48: 
            conflicting_exam_ids.update([exam_a.id, exam_b.id]) #registra etrambi gli ID nel set 
            same_day = exam_a.exam_date.date() == exam_b.exam_date.date() #estrae solo la data, senza l'orario
            diff_location = exam_a.location != exam_b.location #confronta stringhe delle due sedi

            if same_day and diff_location:
                msg = (
                    f"Stesso giorno ({exam_a.exam_date.strftime('%d/%m')}) in due sedi diverse: "
                    f"{exam_a.subject} ({exam_a.location}) e {exam_b.subject} ({exam_b.location})."
                )
            elif hours_diff < 24:
                msg = (
                    f"Distanza critica ({int(hours_diff)} ore): {exam_a.subject} "
                    f"({exam_a.exam_date.strftime('%d/%m %H:%M')}) e {exam_b.subject} "
                    f"({exam_b.exam_date.strftime('%d/%m %H:%M')})."
                )
            else:
                msg = (
                    f"Meno di 48h tra {exam_a.subject} ({exam_a.exam_date.strftime('%d/%m %H:%M')}) "
                    f"e {exam_b.subject} ({exam_b.exam_date.strftime('%d/%m %H:%M')}) — {int(hours_diff)} ore di distanza."
                )

            conflicts.append({ #creazione dell'avviso
                'type': 'proximity_48h',
                'severity': 'warning' if is_initial_overview else 'danger',
                'exam_1': exam_a,
                'exam_2': exam_b,
                'hours_diff': round(hours_diff, 1),
                'message': msg
            })

    #Calcolo avanzamento studio per gli appelli scelti dallo studente
    study_plan = []
    for exam in sorted(selected_exams, key=lambda e: e.exam_date): #Scorre solo gli appelli selezionati ordinandoli dal più vicino al più lontano nel tempo, così nella tabella/sezione di studio vedi prima l'esame più urgente.
        remaining_pages = max(0, exam.total_pages - exam.studied_pages)
        days_left = max(1, (exam.exam_date.date() - now.date()).days)
        pages_per_day = round(remaining_pages / days_left, 1)
        progress_pct = round((exam.studied_pages / exam.total_pages) * 100) if exam.total_pages > 0 else 0

        study_plan.append({ #creazione scheda studio
            'exam': exam,
            'remaining_pages': remaining_pages,
            'days_left': days_left,
            'pages_per_day': pages_per_day,
            'progress_pct': progress_pct,
            'has_conflict': exam.id in conflicting_exam_ids
        })

    return { #restituisce un pacchetto di dati pronto per essere inviati ad HTML
        'is_initial_overview': is_initial_overview,
        'subject_classes': subject_classes,
        'conflicts': conflicts,
        'conflicting_exam_ids': conflicting_exam_ids,
        'selected_count': len(selected_exams),
        'study_plan': study_plan
    }