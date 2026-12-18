(() => {
  const $ = id => document.getElementById(id);
  const fields = [
    ['name', 'Наименование компании', 'ООО «Название»', 'span-full'],
    ['inn', 'ИНН', '10 или 12 цифр', 'span-third'],
    ['kpp', 'КПП', '9 цифр', 'span-third'],
    ['ogrn', 'ОГРН / ОГРНИП', '13 или 15 цифр', 'span-third'],
    ['address', 'Юридический адрес', 'Индекс, город, улица, дом', 'span-full'],
    ['director', 'Руководитель', 'Фамилия Имя Отчество', 'span-full'],
    ['phone', 'Телефон', '+7 (___) ___-__-__', ''],
    ['email', 'Электронная почта', 'mail@company.ru', ''],
    ['bank', 'Наименование банка', 'Название банка', 'span-long'],
    ['bik', 'БИК', '9 цифр', 'span-third'],
    ['account', 'Расчётный счёт', '20 цифр', ''],
    ['corr', 'Корреспондентский счёт', '20 цифр', '']
  ];

  const cfg = window.B2B_CONFIG || {};
  let conflicts = new Set();
  let serverErrors = {};
  let busy = false;
  let dirty = false;
  let toastTimer = null;

  // Render fields into company & banking containers
  const companyWrap = $('b2bCompanyFields');
  const bankingWrap = $('b2bBankingFields');
  if (!companyWrap || !bankingWrap) return;

  for (const [i, [key, label, hint, span]] of fields.entries()) {
    const wrap = document.createElement('div');
    wrap.className = 'b2b-field' + (span ? ' ' + span : '');
    const lbl = document.createElement('label');
    lbl.htmlFor = 'b2b_' + key;
    lbl.textContent = label;
    const input = document.createElement('input');
    input.id = 'b2b_' + key;
    input.name = key;
    input.autocomplete = 'off';
    input.placeholder = hint;
    input.spellcheck = false;
    input.inputMode = numberLengths[key] ? 'numeric' : key === 'phone' ? 'tel' : key === 'email' ? 'email' : 'text';
    const note = document.createElement('small');
    note.className = 'b2b-note';
    note.id = 'b2b_' + key + '_note';
    input.setAttribute('aria-describedby', note.id);
    input.addEventListener('input', () => {
      dirty = true;
      conflicts.delete(key);
      delete serverErrors[key];
      refresh();
    });
    wrap.append(lbl, input, note);
    (i < 8 ? companyWrap : bankingWrap).append(wrap);
  }

  function values() {
    const out = {};
    for (const [k] of fields) {
      const v = $('b2b_' + k).value.trim();
      if (v) out[k] = v;
    }
    return out;
  }

  function refresh() {
    const data = values();
    const count = Object.keys(data).length;
    const badge = $('b2bCount');
    badge.textContent = count + ' из ' + fields.length;
    badge.classList.toggle('has-data', count > 0);

    for (const [k] of fields) {
      const msg = serverErrors[k]
        || (conflicts.has(k) ? 'Найдено несколько значений. Сверьте с документом.' : '')
        || (!valid(k, data[k]) ? 'Проверьте корректность значения' : '');
      $('b2b_' + k + '_note').textContent = msg;
      $('b2b_' + k).setAttribute('aria-invalid', String(!!msg));
    }

    $('b2bCopyBtn').disabled = busy || !count;
    $('b2bSaveBtn').disabled = busy || !count;
    $('b2bResetBtn').disabled = busy;
  }

  function showInfo(msg = '', warn = false) {
    const el = $('b2bMessage');
    el.textContent = msg;
    el.className = 'b2b-msg' + (warn ? ' is-warn' : '');
    el.hidden = !msg;
  }

  function toast(msg) {
    clearTimeout(toastTimer);
    const el = $('b2bToast');
    el.hidden = false;
    el.textContent = msg;
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function openDialog(title, body, options = []) {
    const dlg = $('b2bDialog');
    $('b2bDialogTitle').textContent = title;
    $('b2bDialogBody').textContent = body;
    const optsEl = $('b2bDialogOpts');
    optsEl.replaceChildren();
    for (const [label, action, isPrimary] of options) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'b2b-btn ' + (isPrimary ? 'b2b-btn-primary' : 'b2b-btn-secondary');
      b.textContent = label;
      b.onclick = () => { dlg.close(); if (action) action(); };
      optsEl.append(b);
    }
    dlg.showModal();
  }

  $('b2bDialogClose').onclick = () => $('b2bDialog').close();

  function fillForm(data = {}, bad = new Set(), raw = '', fileName = '') {
    conflicts = bad;
    serverErrors = {};
    dirty = false;
    for (const [k] of fields) {
      $('b2b_' + k).value = data[k] || '';
    }
    const rawEl = $('b2bRaw');
    rawEl.hidden = !raw;
    rawEl.open = false;
    rawEl.querySelector('pre').textContent = raw;
    $('b2bFileName').textContent = fileName || 'Перетащите карточку компании сюда';
    $('b2bPickBtn').textContent = fileName ? 'Загрузить другой файл' : 'Выбрать файл';
    $('b2bTypes').textContent = fileName ? 'Можно загрузить новый документ для замены' : 'DOCX, PDF, JPG, PNG или TXT · до 10 МБ';
    refresh();
  }

  function updateActiveCard(profile) {
    const card = $('b2bStatusCard');
    if (!card) return;
    if (profile && (profile.name || profile.inn)) {
      $('b2bStatusName').textContent = profile.name || ('ИНН ' + profile.inn);
      $('b2bStatusInn').textContent = profile.inn
        ? ('ИНН ' + profile.inn + (profile.kpp ? ' · КПП ' + profile.kpp : ''))
        : 'Реквизиты сохранены';
      card.hidden = false;
      // Update header pill immediately
      document.querySelectorAll('[data-b2b-pill-label]').forEach(el => {
        el.textContent = profile.name || ('ИНН ' + profile.inn);
      });
      document.querySelectorAll('[data-b2b-pill]').forEach(el => {
        el.classList.add('is-active-b2b');
      });
    } else {
      card.hidden = true;
      document.querySelectorAll('[data-b2b-pill-label]').forEach(el => {
        el.textContent = 'Как юрлицо';
      });
      document.querySelectorAll('[data-b2b-pill]').forEach(el => {
        el.classList.remove('is-active-b2b');
      });
    }
  }

  function guardReplace(next) {
    if (busy) return;
    if (Object.keys(values()).length && dirty) {
      openDialog(
        'Заменить текущие реквизиты?',
        'После распознавания документа поля формы будут обновлены новыми данными.',
        [['Отмена', null, false], ['Заменить', next, true]]
      );
    } else {
      next();
    }
  }

  async function processFile(file) {
    if (busy) return;
    busy = true;
    showInfo('Читаем документ…');
    $('b2bPickBtn').disabled = true;
    refresh();

    try {
      const isSample = !file;
      if (isSample) {
        const res = await fetch(cfg.exampleUrl);
        if (!res.ok) throw Error('Не удалось загрузить пример карточки.');
        file = new File([await res.blob()], 'Пример карточки.docx');
      }
      const raw = (await readFile(file, m => showInfo(m))).trim();
      if (raw.length > 150000) throw Error('Выберите документ с меньшим объёмом текста.');
      if (!raw) throw Error('Текст не найден. Попробуйте более чёткий скан.');

      const { data, conflicts: bad } = parseCard(raw);
      if (!Object.keys(data).length && Object.keys(values()).length) {
        throw Error('Реквизиты в файле не найдены. Прежние данные сохранены.');
      }
      fillForm(data, bad, raw, file.name);
      dirty = true;
      const n = Object.keys(values()).length;
      showInfo(
        !n
          ? 'Поля не найдены. Проверьте текст документа ниже и заполните вручную.'
          : isSample
            ? 'Загружен пример карточки. Проверьте поля или загрузите свой файл.'
            : 'Распознано ' + n + ' из ' + fields.length + ' полей. Сверьте значения и нажмите «Сохранить реквизиты».',
        !n
      );
    } catch (e) {
      const msg = e.name === 'PasswordException'
        ? 'Снимите пароль с PDF и повторите загрузку.'
        : /^[А-ЯЁ]/.test(e.message)
          ? e.message
          : 'Не удалось прочитать файл. Проверьте формат или попробуйте другой документ.';
      showInfo(msg, true);
    } finally {
      busy = false;
      $('b2bPickBtn').disabled = false;
      refresh();
    }
  }

  // Upload events
  const dropEl = $('b2bDrop');
  const uploadEl = $('b2bUpload');
  dropEl.addEventListener('click', () => { if (!busy) uploadEl.click(); });
  uploadEl.addEventListener('click', e => e.stopPropagation());
  uploadEl.addEventListener('change', e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) guardReplace(() => processFile(f));
  });
  $('b2bSampleBtn').addEventListener('click', () => guardReplace(() => processFile()));

  window.addEventListener('dragover', e => {
    e.preventDefault();
    dropEl.classList.add('is-active');
  });
  window.addEventListener('dragleave', e => {
    if (!e.relatedTarget) dropEl.classList.remove('is-active');
  });
  window.addEventListener('drop', e => {
    e.preventDefault();
    dropEl.classList.remove('is-active');
    if (!e.dataTransfer.files.length) return;
    if (e.dataTransfer.files.length !== 1) return showInfo('Загрузите один файл за раз.', true);
    const f = e.dataTransfer.files[0];
    guardReplace(() => processFile(f));
  });

  // Reset
  $('b2bResetBtn').addEventListener('click', () => {
    if (!Object.keys(values()).length) {
      fillForm();
      showInfo();
      return;
    }
    openDialog(
      'Очистить поля формы?',
      'Введённые данные и распознанный текст будут удалены из формы (сохранённый профиль останется до удаления).',
      [['Отмена', null, false], ['Очистить', () => { fillForm(); showInfo(); }, true]]
    );
  });

  // Copy
  $('b2bCopyBtn').addEventListener('click', async () => {
    const d = values();
    const text = fields.filter(([k]) => d[k]).map(([k, lbl]) => lbl + ': ' + d[k]).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast('Реквизиты скопированы');
    } catch {
      openDialog('Скопируйте реквизиты', text, [['Закрыть', null, true]]);
    }
  });

  const STORAGE_KEY = 'mc37_business_profile';

  const loadLocalProfile = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && Object.keys(parsed).length ? parsed : null;
    } catch {
      return null;
    }
  };

  const saveLocalProfile = (profile) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {}
  };

  const deleteLocalProfile = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  };

  // Save to backend or localStorage (static mode)
  $('b2bSaveBtn').addEventListener('click', async () => {
    if (busy) return;
    const payload = values();
    if (!Object.keys(payload).length) return;

    if (!cfg.saveUrl) {
      saveLocalProfile(payload);
      dirty = false;
      conflicts = new Set();
      updateActiveCard(payload);
      showInfo('Реквизиты сохранены в профиле юридического лица.');
      toast('Профиль юрлица сохранён');
      refresh();
      return;
    }

    busy = true;
    serverErrors = {};
    const saveBtn = $('b2bSaveBtn');
    const origText = saveBtn.textContent;
    saveBtn.textContent = 'Сохраняем…';
    refresh();

    try {
      const res = await fetch(cfg.saveUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': cfg.csrfToken
        },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        serverErrors = json.errors || {};
        showInfo(json.error || 'Не удалось сохранить реквизиты.', true);
        refresh();
        return;
      }
      saveLocalProfile(json.profile || payload);
      dirty = false;
      conflicts = new Set();
      updateActiveCard(json.profile);
      showInfo('Реквизиты сохранены в профиле юридического лица.');
      toast('Профиль юрлица сохранён');
    } catch {
      showInfo('Ошибка сети при сохранении. Попробуйте ещё раз.', true);
    } finally {
      busy = false;
      saveBtn.textContent = origText;
      refresh();
    }
  });

  // Delete saved company profile
  const delBtn = $('b2bDeleteProfileBtn');
  if (delBtn) {
    delBtn.addEventListener('click', () => {
      openDialog(
        'Удалить профиль юрлица?',
        'Сохранённые реквизиты организации будут удалены из вашего профиля.',
        [['Отмена', null, false], ['Удалить', async () => {
          if (!cfg.deleteUrl) {
            deleteLocalProfile();
            fillForm();
            updateActiveCard(null);
            showInfo();
            toast('Профиль юрлица удалён');
            return;
          }
          try {
            const res = await fetch(cfg.deleteUrl, {
              method: 'POST',
              headers: { 'X-CSRFToken': cfg.csrfToken }
            });
            if (res.ok) {
              deleteLocalProfile();
              fillForm();
              updateActiveCard(null);
              showInfo();
              toast('Профиль юрлица удалён');
            }
          } catch {
            showInfo('Не удалось удалить профиль.', true);
          }
        }, true]]
      );
    });
  }

  // Hydrate initial saved profile from backend or localStorage
  const initialData = (cfg.initialProfile && Object.keys(cfg.initialProfile).length)
    ? cfg.initialProfile
    : loadLocalProfile();
  if (initialData && Object.keys(initialData).length) {
    fillForm(initialData);
    updateActiveCard(initialData);
  } else {
    refresh();
  }
})();
