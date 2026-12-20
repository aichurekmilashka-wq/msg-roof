let state = {
    step: 1,
    roofType: 'odnoskat',
    material: 'metall',
    profile: 'monterrey',
    thickness: 0.35,
    color: '#5E2028',
    colorName: 'RAL 3005 красное вино',
    dimensions: {},
    slopes: [],
    activeSlopeId: null,
    options: {
        uteplitel: false,
        sofit: false,
        stropila: false
    }
};

let lastCalculationData = null;

// Доступные профили выбранного материала
let PROFILE_CONFIG = {};

function getProfileConfig() {
    return PROFILE_CONFIG[state.profile] || Object.values(PROFILE_CONFIG)[0] || { workingWidth: 1.19, maxLength: 7.0 };
}

// SVG-иконки профилей (паттерн id → для визуализации)
const PROFILE_SVG_PATTERN = {
    'c8': 'pat-c20', 'c20': 'pat-c20', 'ns35': 'pat-ns35', 'h57': 'pat-h57', 'h75': 'pat-h75',
    'monterrey': 'pat-monterrey', 'supermonterrey': 'pat-supermonterrey',
    'voln_monterrey': 'pat-voln', 'voln_supermonterrey': 'pat-voln-super',
};

function filterAndRenderProfiles() {
    PROFILE_CONFIG = {};
    const filteredProfiles = {};

    for (const [key, p] of Object.entries(allProfilesData)) {
        if (!p.material || p.material === state.material) {
            filteredProfiles[key] = p;
            PROFILE_CONFIG[key] = {
                name: p.name,
                workingWidth: p.working_width,
                fullWidth: p.full_width || p.working_width,
                maxLength: p.max_length,
                minLength: p.min_length,
                snapMc: p.snap_mc || false,
                colors: p.colors || [],
                material: p.material,
                thicknesses: (p.thicknesses || []).sort((a, b) => a.thickness - b.thickness),
                thicknesses_zn: (p.thicknesses_zn || []).sort((a, b) => a.thickness - b.thickness),
                defaultThickness: p.default_thickness || 0.35,
            };
        }
    }

    const availableKeys = Object.keys(filteredProfiles);
    if (availableKeys.length > 0 && !filteredProfiles[state.profile]) {
        state.profile = availableKeys[0];
    } else if (availableKeys.length === 0) {
        state.profile = null;
    }

    // Устанавливаем минимальную толщину для активного профиля по умолчанию
    if (state.profile && PROFILE_CONFIG[state.profile]) {
        const conf = PROFILE_CONFIG[state.profile];
        const isZinc = state.colorName && (state.colorName.toLowerCase().includes('цинк') || state.colorName.toLowerCase().includes('оцинк'));
        const list = (isZinc && conf.thicknesses_zn && conf.thicknesses_zn.length > 0) ? conf.thicknesses_zn : (conf.thicknesses || []);
        if (list.length > 0) {
            const hasCurrent = list.some(item => Math.abs(item.thickness - (state.thickness || 0)) < 0.001);
            if (!hasCurrent) {
                state.thickness = list[0].thickness; // самая минимальная толщина
            }
        }
    }

    renderProfileCards(filteredProfiles);
    if (state.profile) {
        renderProfileThicknesses(state.profile);
        renderProfileColors(state.profile);
    }
    updatePreviewDiagram();
    updateLayoutDiagram();
}

function renderProfileThicknesses(profileKey) {
    const container = document.getElementById('profile-thickness-picker');
    if (!container) return;

    if (!profileKey || !PROFILE_CONFIG[profileKey]) {
        container.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">Толщины недоступны</p>';
        return;
    }

    const conf = PROFILE_CONFIG[profileKey];
    const isZinc = state.colorName && (state.colorName.toLowerCase().includes('цинк') || state.colorName.toLowerCase().includes('оцинк'));

    let list = (isZinc && conf.thicknesses_zn && conf.thicknesses_zn.length > 0) ? conf.thicknesses_zn : (conf.thicknesses || []);
    if (!list || list.length === 0) {
        container.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">Стандартная толщина</p>';
        return;
    }

    // Сортируем толщины по возрастанию (от самых тонких к толстым)
    list = [...list].sort((a, b) => a.thickness - b.thickness);

    // Проверяем, есть ли текущая толщина в списке, иначе берём самую тонкую (первую)
    const hasCurrent = list.some(item => Math.abs(item.thickness - (state.thickness || 0)) < 0.001);
    if (!hasCurrent) {
        state.thickness = list[0].thickness; // по умолчанию самая тонкая
    }

    container.innerHTML = list.map(item => {
        const isActive = Math.abs(item.thickness - state.thickness) < 0.001 ? 'active' : '';
        return `
        <div class="thickness-card ${isActive}" data-thickness="${item.thickness}">
            <span class="thickness-val">${item.label || (item.thickness + ' мм')}</span>
        </div>`;
    }).join('');

    container.querySelectorAll('.thickness-card').forEach(card => {
        card.addEventListener('click', () => {
            container.querySelectorAll('.thickness-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            state.thickness = parseFloat(card.dataset.thickness);
            updatePreviewDiagram();
            updateLayoutDiagram();
            if (accessoriesData && accessoriesData.length > 0) {
                loadAccessoryRequirements();
            }
        });
    });
}

function renderProfileColors(profileKey) {
    const container = document.getElementById('profile-color-picker');
    if (!container) return;

    if (!profileKey || !PROFILE_CONFIG[profileKey]) {
        container.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">Цвета не применимы для выбранного материала</p>';
        return;
    }

    const conf = PROFILE_CONFIG[profileKey] || Object.values(PROFILE_CONFIG)[0];
    const colors = (conf && conf.colors && conf.colors.length > 0) ? conf.colors : [
        { name: 'RAL 8017 шоколад', hex: '#44322D' },
        { name: 'RAL 7024 мокрый асфальт', hex: '#474A50' },
        { name: 'RAL 6005 зеленый мох', hex: '#0F4336' },
        { name: 'RAL 3005 красное вино', hex: '#5E2028' }
    ];

    const hasCurrentColor = colors.some(c => (c.hex || '').toLowerCase() === (state.color || '').toLowerCase());
    if (!hasCurrentColor && colors.length > 0) {
        state.color = colors[0].hex;
        state.colorName = colors[0].name;
    } else if (!state.colorName) {
        const found = colors.find(c => (c.hex || '').toLowerCase() === (state.color || '').toLowerCase());
        state.colorName = found ? found.name : colors[0].name;
    }

    container.innerHTML = colors.map(c => {
        const isActive = (c.hex || '').toLowerCase() === (state.color || '').toLowerCase() ? 'active' : '';
        return `<div class="color-swatch ${isActive}" style="background-color: ${c.hex};" data-color="${c.hex}" data-title="${c.name}" title="${c.name}"></div>`;
    }).join('');

    container.querySelectorAll('.color-swatch').forEach(sw => {
        sw.addEventListener('click', () => {
            container.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
            sw.classList.add('active');
            state.color = sw.getAttribute('data-color');
            state.colorName = sw.getAttribute('data-title');
            renderProfileThicknesses(state.profile);
            updatePreviewDiagram();
            updateLayoutDiagram();
            if (accessoriesData && accessoriesData.length > 0) {
                renderAccessories();
                loadAccessoryRequirements();
            }
        });
    });

    updatePreviewDiagram();
    if (accessoriesData && accessoriesData.length > 0) {
        renderAccessories();
    }
}

function renderProfileCards(profiles) {
    const container = document.getElementById('profile-types');
    if (!container) return;

    const keys = Object.keys(profiles);
    if (keys.length === 0) {
        container.innerHTML = '<div style="grid-column: 1 / -1; padding: 24px; text-align: center; color: var(--text-muted); background: #f8fafc; border-radius: 8px; border: 1px dashed var(--border);"><p style="margin:0; font-weight:500;">Для данного материала нет доступных стандартных профилей.</p><p style="margin:6px 0 0; font-size:13px;">Расчёт будет выполнен по индивидуальному согласованию с менеджером.</p></div>';
        const colorContainer = document.getElementById('profile-color-picker');
        if (colorContainer) colorContainer.innerHTML = '';
        const thickContainer = document.getElementById('profile-thickness-picker');
        if (thickContainer) thickContainer.innerHTML = '';
        return;
    }

    // Если текущий профиль больше не доступен — берём первый
    if (!profiles[state.profile]) {
        state.profile = keys[0];
    }

    container.innerHTML = keys.map(key => {
        const p = profiles[key];
        const patId = PROFILE_SVG_PATTERN[key] || 'pat-c20';
        const isActive = key === state.profile ? 'active' : '';
        return `
        <div class="card-radio profile-card ${isActive}" data-profile="${key}">
            <svg width="80" height="80" viewBox="0 0 100 100" style="overflow:visible;">
                <g transform="translate(50,25) scale(1,0.6) rotate(45)">
                    <polygon points="0,60 60,60 60,65 -5,65" fill="#94a3b8"/>
                    <polygon points="60,0 60,60 65,65 65,-5" fill="#64748b"/>
                    <rect x="0" y="0" width="60" height="60" fill="#e2e8f0"/>
                    <rect x="0" y="0" width="60" height="60" fill="url(#${patId})"/>
                </g>
            </svg>
            <span>${p.name}</span>
        </div>`;
    }).join('');

    // Вешаем обработчики клика
    container.querySelectorAll('.profile-card').forEach(card => {
        card.addEventListener('click', () => {
            container.querySelectorAll('.profile-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            state.profile = card.dataset.profile;
            state.thickness = null; // выбираем минимальную толщину для нового профиля
            renderProfileThicknesses(state.profile);
            renderProfileColors(state.profile);
            updatePreviewDiagram();
            updateLayoutDiagram();
        });
    });

    renderProfileThicknesses(state.profile);
    renderProfileColors(state.profile);
}

let currentSlopeStats = { slopeArea: 0, totalSheetsArea: 0, usefulSheetsArea: 0, wastePercent: 0 };



// Config for dimension inputs by roof type
const dimensionsConfig = {
    'odnoskat': [
        { id: 'w', label: 'Ширина ската (W), м', value: 2 },
        { id: 'h1', label: 'Длина ската (H1), м', value: 3 }
    ],
    'dvuskat': [
        { id: 'w', label: 'Ширина ската (W), м', value: 5 },
        { id: 'h1', label: 'Длина ската (H1), м', value: 4 },
        { id: 'h2', label: 'Длина ската (H2), м', value: 4 }
    ],
    'valm': [
        { id: 'w', label: 'Ширина ската (W), м', value: 8 },
        { id: 'w_kon', label: 'Ширина конька, м', value: 3 },
        { id: 'h1', label: 'Высота трапеции (H1), м', value: 4 },
        { id: 'w2', label: 'Ширина ската 2, м', value: 6 }
    ],
    'shatr': [
        { id: 'w', label: 'Ширина ската 1 (W), м', value: 5 },
        { id: 'h1', label: 'Высота 1 (H1), м', value: 4 },
        { id: 'w2', label: 'Ширина ската 2, м', value: 5 },
        { id: 'h2', label: 'Высота 2 (H2), м', value: 4 }
    ],
    'mansard': [
        { id: 'w', label: 'Ширина ската (W), м', value: 6 },
        { id: 'h1', label: 'Длина верхнего ската (H1), м', value: 3 },
        { id: 'h2', label: 'Длина нижнего ската (H2), м', value: 3 }
    ]
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initSelectionListeners();
    renderDimensions();
});

function initSelectionListeners() {
    // Roof Types
    document.querySelectorAll('#roof-types .card-radio').forEach(card => {
        card.addEventListener('click', () => {
            document.querySelectorAll('#roof-types .card-radio').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            state.roofType = card.dataset.type;
            renderDimensions();
        });
    });

    // Materials
    document.querySelectorAll('#roof-materials .card-radio').forEach(card => {
        card.addEventListener('click', () => {
            document.querySelectorAll('#roof-materials .card-radio').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            state.material = card.dataset.material;
            state.profile = null; // выбираем самый тонкий профиль по умолчанию
            state.thickness = null; // выбираем самую тонкую толщину
            filterAndRenderProfiles();
        });
    });

    // Profiles
    document.querySelectorAll('.card-radio[data-profile]').forEach(card => {
        card.addEventListener('click', () => {
            document.querySelectorAll('.card-radio[data-profile]').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            state.profile = card.getAttribute('data-profile');
            updatePreviewDiagram();
        });
    });

    // Tabs Navigation
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.step-content').forEach(c => c.classList.remove('active'));

            tab.classList.add('active');
            let stepId = tab.getAttribute('data-step');
            document.getElementById('step' + stepId).classList.add('active');

            if (stepId === '1') updatePreviewDiagram();
            if (stepId === '3') updateLayoutDiagram();

            // Auto-scroll smoothly to the top of the calculator
            setTimeout(() => {
                document.querySelector('.calc-container').scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 50);
        });
    });

}


function initSlopes() {
    let type = state.roofType;
    let oldSlopes = state.slopes || [];
    let newSlopes = [];

    let w = state.dimensions['w'] || 1;
    let h1 = state.dimensions['h1'] || 1;
    let h2 = state.dimensions['h2'] || 1;
    let w2 = state.dimensions['w2'] || 1;
    let w_kon = state.dimensions['w_kon'] || 1;

    function addSlope(id, title, width, height, shape, topWidth = 0) {
        let existing = oldSlopes.find(s => s.id === id);
        let maxL;
        if (existing && Math.abs(existing.h - height) < 0.001) {
            // Высота не изменилась — сохраняем пользовательское значение
            maxL = existing.maxLength;
        } else {
            // Высота изменилась (или скат новый) — сбрасываем на высоту ската
            maxL = height;
        }
        maxL = Math.max(0.1, Math.min(height, maxL)); // защита от некорректных значений


        newSlopes.push({
            id: id,
            title: title,
            w: width,
            h: height,
            shape: shape,
            topWidth: topWidth,
            maxLength: maxL,
            offset: existing ? existing.offset : 0
        });
    }

    if (type === 'odnoskat') {
        addSlope('front', 'Скат 1', w, h1, 'rect');
    } else if (type === 'dvuskat') {
        addSlope('front', 'Скат 1', w, h1, 'rect');
        addSlope('back', 'Скат 2', w, h2, 'rect');
    } else if (type === 'valm') {
        let h_side = state.dimensions['h2'] || h1;
        addSlope('front', 'Скат 1 (Фронт)', w, h1, 'trapezoid', w_kon);
        addSlope('back', 'Скат 2 (Тыл)', w, h1, 'trapezoid', w_kon);
        addSlope('left', 'Скат 3 (Лев)', w2, h_side, 'triangle', 0);
        addSlope('right', 'Скат 4 (Прав)', w2, h_side, 'triangle', 0);

    } else if (type === 'shatr') {
        addSlope('front', 'Скат 1 (Фронт)', w, h1, 'triangle', 0);
        addSlope('back', 'Скат 2 (Тыл)', w, h1, 'triangle', 0);
        addSlope('left', 'Скат 3 (Лев)', w2, h2, 'triangle', 0);
        addSlope('right', 'Скат 4 (Прав)', w2, h2, 'triangle', 0);
    } else if (type === 'mansard') {
        addSlope('top1', 'Верх 1 (Фронт)', w, h1, 'rect');
        addSlope('bot1', 'Низ 1 (Фронт)', w, h2, 'rect');
        addSlope('top2', 'Верх 2 (Тыл)', w, h1, 'rect');
        addSlope('bot2', 'Низ 2 (Тыл)', w, h2, 'rect');
    }

    state.slopes = newSlopes;
    // Ensure only one valid active slope is selected
    if (!state.activeSlopeId || !newSlopes.some(s => s.id === state.activeSlopeId)) {
        state.activeSlopeId = newSlopes[0].id;
    }
    renderSlopesSettings();
}

function renderSlopesSettings() {
    const container = document.getElementById('slopes-list');
    if (!container) return;

    const isMc = PROFILE_CONFIG[state.profile] && PROFILE_CONFIG[state.profile].snapMc;

    let html = '';
    state.slopes.forEach(slope => {
        let activeClass = slope.id === state.activeSlopeId ? 'active' : '';
        let warnHtml = '';
        if (isMc && isForbiddenMcLength(slope.maxLength)) {
            const snapped = snapToValidMcLength(slope.maxLength);
            warnHtml = `<div class="mc-length-warning">⚠ Недопустимая длина. Будет использовано <b>${fmtM(snapped)} м</b></div>`;
        }
        html += `
            <div class="slope-card ${activeClass}" data-id="${slope.id}">
                <h4>${slope.title}</h4>
                <div class="form-group" style="margin-bottom: 0;">
                    <label>Макс. длина листа (м)</label>
                    <input type="number" class="slope-max-length" value="${slope.maxLength}" min="0.1" max="${slope.h}" step="0.05">
                    ${warnHtml}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;

    container.querySelectorAll('.slope-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if(e.target.tagName === 'INPUT') return;
            state.activeSlopeId = card.getAttribute('data-id');
            renderSlopesSettings();
            updateLayoutDiagram();
        });

        let id = card.getAttribute('data-id');
        let slope = state.slopes.find(s => s.id === id);

        card.querySelector('.slope-max-length').addEventListener('input', (e) => {
            let val = parseFloat(e.target.value) || 0.1;
            val = Math.max(0.1, Math.min(slope.h, val));
            e.target.value = val;
            slope.maxLength = val;
            // Обновить предупреждение для МЧ
            let warn = card.querySelector('.mc-length-warning');
            if (isMc) {
                if (isForbiddenMcLength(val)) {
                    const snapped = snapToValidMcLength(val);
                    if (!warn) {
                        warn = document.createElement('div');
                        warn.className = 'mc-length-warning';
                        e.target.insertAdjacentElement('afterend', warn);
                    }
                    warn.innerHTML = `⚠ Недопустимая длина. Будет использовано <b>${fmtM(snapped)} м</b>`;
                } else if (warn) {
                    warn.remove();
                }
            }
            if(state.activeSlopeId === id) updateLayoutDiagram();
        });
    });
}




function renderDimensions() {
    const container = document.getElementById('dimension-inputs');
    container.innerHTML = '';

    const fields = dimensionsConfig[state.roofType];
    fields.forEach(field => {
        // Use saved state if it exists, otherwise default
        const currentValue = state.dimensions[field.id] !== undefined ? state.dimensions[field.id] : field.value;

        const div = document.createElement('div');
        div.className = 'form-group';
        div.innerHTML = `
            <label for="dim-${field.id}">${field.label}</label>
            <div class="range-slider-wrapper">
                <input type="range" id="range-${field.id}" min="0.5" max="25" step="0.1" value="${currentValue}">
                <input type="number" id="dim-${field.id}" step="0.1" value="${currentValue}">
            </div>
        `;
        container.appendChild(div);

        // Bind events to sync range and number inputs and save to state
        const range = div.querySelector(`#range-${field.id}`);
        const num = div.querySelector(`#dim-${field.id}`);

        range.addEventListener('input', (e) => {
            num.value = e.target.value;
            state.dimensions[field.id] = parseFloat(e.target.value);
            updatePreviewDiagram();
            if (document.getElementById('step-3')?.classList.contains('active')) {
                initSlopes();
                renderSlopesSettings();
                updateLayoutDiagram();
            }
        });

        num.addEventListener('input', (e) => {
            range.value = e.target.value;
            state.dimensions[field.id] = parseFloat(e.target.value);
            updatePreviewDiagram();
            if (document.getElementById('step-3')?.classList.contains('active')) {
                initSlopes();
                renderSlopesSettings();
                updateLayoutDiagram();
            }
        });


        // Ensure state has the initial value on render
        if (state.dimensions[field.id] === undefined) {
            state.dimensions[field.id] = currentValue;
        }

        let input = document.getElementById(`dim-${field.id}`);
        if (input) {
            state.dimensions[field.id] = parseFloat(input.value) || 0;
        }
    });

    initSlopes();
    updatePreviewDiagram();
    updateLayoutDiagram();

    // Generate highly detailed 3D stacked SVG icons for profile cards
    document.querySelectorAll('.profile-card').forEach(card => {
        let type = card.getAttribute('data-profile');
        let svg = card.querySelector('svg');
        if(!svg) return;

        let w = 60, h = 60;
        let isTile = type.includes('monterrey') || type.includes('voln');
        let isFlat = type.includes('gladkiy');

        let content = `<g transform="translate(50, 15) scale(1, 0.6) rotate(45)">`;

        let layers = isFlat ? 1 : 4;

        for(let layer=layers-1; layer>=0; layer--) {
            let offset = layer * 3;
            content += `<g transform="translate(-${offset}, -${offset})">`;

            if (isFlat) {
                content += `<polygon points="0,${h} ${w},${h} ${w},${h+2} 0,${h+2}" fill="#94a3b8" />`;
                content += `<polygon points="${w},0 ${w},${h} ${w+2},${h} ${w+2},0" fill="#64748b" />`;
                content += `<rect x="0" y="0" width="${w}" height="${h}" fill="#e2e8f0" />`;
                content += `<rect x="0" y="0" width="${w}" height="${h}" fill="url(#pat-${type})" />`;
            } else {
                // Generate corrugated front face path
                let waves = isTile ? 3 : 5;
                if(type.includes('h57') || type.includes('h75')) waves = 2;

                let step = w / waves;
                let dF = `M 0,${h} `;
                let dB = ``;

                if (isTile) {
                    for(let i=0; i<waves; i++) {
                        let sx = i*step;
                        dF += `Q ${sx + step*0.5},${h+5} ${sx + step},${h} `;
                        dB = `Q ${sx + step*0.5},${h+8} ${sx + step},${h+3} ` + dB;
                    }
                } else {
                    for(let i=0; i<waves; i++) {
                        let sx = i*step;
                        dF += `L ${sx + step*0.2},${h} L ${sx + step*0.3},${h+3} L ${sx + step*0.8},${h+3} L ${sx + step*0.9},${h} `;
                        let rb = `L ${sx + step*0.9},${h+3} L ${sx + step*0.8},${h+6} L ${sx + step*0.3},${h+6} L ${sx + step*0.2},${h+3} `;
                        dB = rb + dB;
                    }
                }

                dF += `L ${w},${h+3} `;
                dB = `L ${w},${h} ` + dB;
                let pathStr = dF + dB + `L 0,${h+3} Z`;

                // Front edge
                content += `<path d="${pathStr}" fill="${layer === 0 ? '#94a3b8' : '#cbd5e1'}" stroke="#333" stroke-width="0.5"/>`;

                // Side edge
                let dS = `M ${w},0 `;
                if(isTile) {
                    let steps = 3;
                    let stH = h/steps;
                    for(let i=0; i<steps; i++) {
                        dS += `L ${w},${i*stH} L ${w+2},${i*stH} L ${w+2},${(i+1)*stH} `;
                    }
                } else {
                    dS += `L ${w},${h} L ${w+2},${h} L ${w+2},0 `;
                }
                dS += `Z`;
                content += `<path d="${dS}" fill="${layer === 0 ? '#64748b' : '#94a3b8'}" stroke="#333" stroke-width="0.5"/>`;

                // Top surface (only draw for top layer to save performance and ensure correct rendering order)
                if (layer === 0) {
                    content += `<rect x="0" y="0" width="${w}" height="${h}" fill="#e2e8f0" />`;
                    content += `<rect x="0" y="0" width="${w}" height="${h}" fill="url(#pat-${type})" />`;
                }
            }
            content += `</g>`;
        }

        content += `</g>`;
        svg.innerHTML = content;
    });
}


function getVal(id) {
    const el = document.getElementById(`dim-${id}`);
    return el ? parseFloat(el.value) || 0 : 0;
}

function shadeColor(color, percent) {
    let R = parseInt(color.substring(1,3),16);
    let G = parseInt(color.substring(3,5),16);
    let B = parseInt(color.substring(5,7),16);

    R = parseInt(R * (100 + percent) / 100);
    G = parseInt(G * (100 + percent) / 100);
    B = parseInt(B * (100 + percent) / 100);

    R = (R<255)?R:255;
    G = (G<255)?G:255;
    B = (B<255)?B:255;
    R = (R>0)?R:0;
    G = (G>0)?G:0;
    B = (B>0)?B:0;

    let RR = ((R.toString(16).length==1)?"0"+R.toString(16):R.toString(16));
    let GG = ((G.toString(16).length==1)?"0"+G.toString(16):G.toString(16));
    let BB = ((B.toString(16).length==1)?"0"+B.toString(16):B.toString(16));

    return "#"+RR+GG+BB;
}

function updatePreviewDiagram() {
    const svg = document.getElementById('roof-preview-svg');
    if (!svg) return;

    let polys = [];
    let labels = [];

    function addPoly(pts, cls) { polys.push({ pts, cls }); }
    function addLabel(p1, p2, text, xOff=0, yOff=0) { labels.push({ p1, p2, text, xOff, yOff }); }

    const type = state.roofType;
    let w_h = 1.5; // wall height baseline

    if (type === 'odnoskat') {
        let w = getVal('w') || 1;
        let h1 = getVal('h1') || 1;
        let D = h1 * 0.8;
        let H = h1 * 0.4;

        let p0 = {x: -w/2, y: 0, z: D/2};
        let p1 = {x: w/2, y: 0, z: D/2};
        let p2 = {x: w/2, y: H, z: -D/2};
        let p3 = {x: -w/2, y: H, z: -D/2};

        addPoly([p0, p1, {x:w/2,y:-w_h,z:D/2}, {x:-w/2,y:-w_h,z:D/2}], 'wall-front');
        addPoly([p1, p2, {x:w/2,y:-w_h,z:-D/2}, {x:w/2,y:-w_h,z:D/2}], 'wall-side');
        addPoly([p0, p1, p2, p3], 'roof-main');

        addLabel(p0, p1, `${w} м`, 0, 15);
        addLabel(p1, p2, `${h1} м`, 15, 0);
    }
    else if (type === 'dvuskat') {
        let w = getVal('w') || 1;
        let h1 = getVal('h1') || 1;
        let h2 = getVal('h2') || 1;
        let D1 = h1 * 0.8; let D2 = h2 * 0.8;
        let H = (h1+h2)*0.25;

        let r1 = {x: -w/2, y: H, z: 0}, r2 = {x: w/2, y: H, z: 0};
        let f1 = {x: -w/2, y: 0, z: D1}, f2 = {x: w/2, y: 0, z: D1};
        let b1 = {x: -w/2, y: 0, z: -D2}, b2 = {x: w/2, y: 0, z: -D2};

        addPoly([f1, f2, {x:w/2,y:-w_h,z:D1}, {x:-w/2,y:-w_h,z:D1}], 'wall-front');
        addPoly([{x:w/2,y:-w_h,z:D1}, {x:w/2,y:-w_h,z:-D2}, b2, f2], 'wall-side');
        addPoly([f2, r2, b2], 'wall-side'); // gable

        addPoly([b1, b2, r2, r1], 'roof-dark');
        addPoly([f1, f2, r2, r1], 'roof-main');

        addLabel(f1, f2, `${w} м`, 0, 15);
        addLabel(f2, r2, `${h1} м`, 15, 10);
        addLabel(r2, b2, `${h2} м`, 15, -10);
    }
    else if (type === 'valm' || type === 'shatr') {
        let w = getVal('w') || 1;
        let w2 = getVal('w2') || w;
        let h1 = getVal('h1') || 1;
        let h2 = getVal('h2') || (type === 'valm' ? h1 : 1);
        let w_kon = type === 'valm' ? (getVal('w_kon') || 0) : 0;

        let D = w2/2; let W_half = w/2; let K_half = w_kon/2;
        let H = h1 * 0.6;

        let f1 = {x:-W_half, y:0, z:D}, f2 = {x:W_half, y:0, z:D};
        let b1 = {x:-W_half, y:0, z:-D}, b2 = {x:W_half, y:0, z:-D};
        let r1 = {x:-K_half, y:H, z:0}, r2 = {x:K_half, y:H, z:0};

        addPoly([f1, f2, {x:W_half, y:-w_h, z:D}, {x:-W_half, y:-w_h, z:D}], 'wall-front');
        addPoly([f2, b2, {x:W_half, y:-w_h, z:-D}, {x:W_half, y:-w_h, z:D}], 'wall-side');

        addPoly([b2, b1, r1, r2], 'roof-dark'); // back
        addPoly([b1, f1, r1], 'roof-dark'); // left tri
        addPoly([f2, b2, r2], 'roof-side'); // right tri
        addPoly([f1, f2, r2, r1], 'roof-main'); // front

        addLabel(f1, f2, `${w} м`, 0, 15);
        if (type === 'valm') addLabel(r1, r2, `${w_kon} м`, 0, -10);
        addLabel(f2, r2, `${h1} м`, 0, 0);
        addLabel(f2, b2, `${w2} м`, 25, 10);
    }
    else if (type === 'mansard') {
        let w = getVal('w') || 1;
        let h1 = getVal('h1') || 1;
        let h2 = getVal('h2') || 1;

        let D1 = h1 * 0.6; let D2 = h2 * 0.4;
        let H1 = h1 * 0.4; let H2 = h2 * 0.8;

        let r1 = {x:-w/2, y:H1+H2, z:0}, r2 = {x:w/2, y:H1+H2, z:0};
        let br1f = {x:-w/2, y:H2, z:D1}, br2f = {x:w/2, y:H2, z:D1};
        let br1b = {x:-w/2, y:H2, z:-D1}, br2b = {x:w/2, y:H2, z:-D1};
        let f1 = {x:-w/2, y:0, z:D1+D2}, f2 = {x:w/2, y:0, z:D1+D2};
        let b1 = {x:-w/2, y:0, z:-(D1+D2)}, b2 = {x:w/2, y:0, z:-(D1+D2)};

        addPoly([f1, f2, {x:w/2, y:-w_h, z:D1+D2}, {x:-w/2, y:-w_h, z:D1+D2}], 'wall-front');
        addPoly([{x:w/2,y:-w_h,z:D1+D2}, {x:w/2,y:-w_h,z:-(D1+D2)}, b2, f2], 'wall-side');
        addPoly([f2, br2f, r2, br2b, b2], 'wall-side');

        addPoly([br1b, br2b, r2, r1], 'roof-dark'); // top back
        addPoly([b1, b2, br2b, br1b], 'roof-dark'); // bot back
        addPoly([br1f, br2f, r2, r1], 'roof-side'); // top front
        addPoly([f1, f2, br2f, br1f], 'roof-main'); // bot front

        addLabel(f1, f2, `${w} м`, 0, 15);
        addLabel(f2, br2f, `${h2} м`, 15, 10);
        addLabel(br2f, r2, `${h1} м`, 15, 0);
    }

    // Isometric projection function
    function project(p, scale, cx, cy) {
        const ax = 0.866, ay = 0.5;
        return {
            x: cx + (p.x - p.z) * ax * scale,
            y: cy + (p.x + p.z) * ay * scale - p.y * scale
        };
    }

    // 1. Calculate bounding box with scale=1
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    polys.forEach(poly => {
        poly.pts.forEach(p => {
            let proj = project(p, 1, 0, 0);
            if(proj.x < minX) minX = proj.x; if(proj.x > maxX) maxX = proj.x;
            if(proj.y < minY) minY = proj.y; if(proj.y > maxY) maxY = proj.y;
        });
    });

    // 2. Determine scale and center
    const pad = 40; // padding for labels
    const maxW = 300 - pad*2;
    const maxH = 200 - pad*2;
    const bboxW = maxX - minX || 1;
    const bboxH = maxY - minY || 1;
    const scale = Math.min(maxW / bboxW, maxH / bboxH);

    // Offset to center the bounding box in the 300x200 canvas
    const cx = 150 - (minX + maxX) / 2 * scale;
    const cy = 100 - (minY + maxY) / 2 * scale;

    // 3. Render SVG
    let html = '';

    const profilePatterns = {
        'c8': `<rect width="1" height="1" fill="rgba(0,0,0,0.15)" /><rect width="0.3" height="1" fill="rgba(255,255,255,0.4)" /><rect x="0.3" width="0.4" height="1" fill="rgba(255,255,255,0.05)" /><rect x="0.7" width="0.3" height="1" fill="rgba(0,0,0,0.4)" />`,
        'c20': `<rect width="1" height="1" fill="rgba(0,0,0,0.25)" /><rect width="0.2" height="1" fill="rgba(255,255,255,0.5)" /><rect x="0.2" width="0.6" height="1" fill="rgba(255,255,255,0.05)" /><rect x="0.8" width="0.2" height="1" fill="rgba(0,0,0,0.5)" />`,
        'ns35': `<rect width="1" height="1" fill="rgba(0,0,0,0.3)" /><rect width="0.2" height="1" fill="rgba(255,255,255,0.6)" /><rect x="0.2" width="0.6" height="1" fill="rgba(255,255,255,0.1)" /><rect x="0.8" width="0.2" height="1" fill="rgba(0,0,0,0.6)" />`,
        'h57': `<rect width="1" height="1" fill="rgba(0,0,0,0.4)" /><rect width="0.2" height="1" fill="rgba(255,255,255,0.65)" /><rect x="0.2" width="0.6" height="1" fill="rgba(255,255,255,0.1)" /><rect x="0.8" width="0.2" height="1" fill="rgba(0,0,0,0.7)" />`,
        'h75': `<rect width="1" height="1" fill="rgba(0,0,0,0.45)" /><rect width="0.2" height="1" fill="rgba(255,255,255,0.7)" /><rect x="0.2" width="0.6" height="1" fill="rgba(255,255,255,0.1)" /><rect x="0.8" width="0.2" height="1" fill="rgba(0,0,0,0.8)" />`,
        'monterrey': `<rect width="1" height="1" fill="rgba(0,0,0,0.2)" /><rect width="0.3" height="1" fill="rgba(255,255,255,0.5)" /><rect x="0.3" width="0.4" height="1" fill="rgba(255,255,255,0.05)" /><rect x="0.7" width="0.3" height="1" fill="rgba(0,0,0,0.4)" /><rect y="0.8" width="1" height="0.05" fill="rgba(255,255,255,0.5)" /><rect y="0.85" width="1" height="0.15" fill="rgba(0,0,0,0.7)" />`,
        'supermonterrey': `<rect width="1" height="1" fill="rgba(0,0,0,0.2)" /><rect width="0.3" height="1" fill="rgba(255,255,255,0.5)" /><rect x="0.3" width="0.4" height="1" fill="rgba(255,255,255,0.05)" /><rect x="0.7" width="0.3" height="1" fill="rgba(0,0,0,0.4)" /><rect y="0.8" width="1" height="0.05" fill="rgba(255,255,255,0.5)" /><rect y="0.85" width="1" height="0.15" fill="rgba(0,0,0,0.7)" />`,
        'voln_monterrey': `<rect width="1" height="1" fill="rgba(0,0,0,0.15)" /><rect width="0.5" height="1" fill="rgba(255,255,255,0.3)" /><rect y="0.85" width="1" height="0.15" fill="rgba(0,0,0,0.5)" />`,
        'voln_supermonterrey': `<rect width="1" height="1" fill="rgba(0,0,0,0.15)" /><rect width="0.5" height="1" fill="rgba(255,255,255,0.3)" /><rect y="0.85" width="1" height="0.15" fill="rgba(0,0,0,0.5)" />`,
        'gladkiy_ral': `<rect width="1" height="1" fill="rgba(255,255,255,0)" />`,
        'gladkiy': `<rect width="1" height="1" fill="rgba(255,255,255,0)" />`
    };

    const profileSizes = {
        'c8': {w: 0.1, h: 1, d: 0.02},
        'c20': {w: 0.15, h: 1, d: 0.03},
        'ns35': {w: 0.2, h: 1, d: 0.05},
        'h57': {w: 0.25, h: 1, d: 0.07},
        'h75': {w: 0.3, h: 1, d: 0.09},
        'monterrey': {w: 0.2, h: 0.35, d: 0.04},
        'supermonterrey': {w: 0.2, h: 0.4, d: 0.05},
        'voln_monterrey': {w: 0.2, h: 0.35, d: 0.04},
        'voln_supermonterrey': {w: 0.2, h: 0.4, d: 0.05},
        'gladkiy_ral': {w: 1, h: 1, d: 0},
        'gladkiy': {w: 1, h: 1, d: 0}
    };

    polys.forEach((poly, idx) => {
        const ptsStr = poly.pts.map(p => {
            let pr = project(p, scale, cx, cy);
            return `${pr.x},${pr.y}`;
        }).join(' ');

        let colorClass = poly.cls;
        let fill = '';
        if (poly.cls === 'roof-main') fill = `style="fill: ${state.color}"`;
        if (poly.cls === 'roof-side') fill = `style="fill: ${shadeColor(state.color, 20)}"`;
        if (poly.cls === 'roof-dark') fill = `style="fill: ${shadeColor(state.color, -20)}"`;

        html += `<polygon points="${ptsStr}" class="${colorClass}" ${fill} stroke="#222" stroke-width="0.5"/>`;

        if (poly.cls.includes('roof')) {
            // Affine transform for perfect 3D texture projection
            let p0 = poly.pts[0];
            let p1 = poly.pts[1];
            let p2 = poly.pts[poly.pts.length-1];

            let distW = Math.sqrt((p1.x-p0.x)**2 + (p1.y-p0.y)**2 + (p1.z-p0.z)**2) || 1;
            let distH = Math.sqrt((p2.x-p0.x)**2 + (p2.y-p0.y)**2 + (p2.z-p0.z)**2) || 1;

            let pr0 = project(p0, scale, cx, cy);
            let pr1 = project(p1, scale, cx, cy);
            let pr2 = project(p2, scale, cx, cy);

            let physW = profileSizes[state.profile].w;
            let physH = profileSizes[state.profile].h;
            let physD = profileSizes[state.profile].d;

            let fracW = physW / distW;
            let fracH = physH / distH;

            let vX = { x: (pr1.x - pr0.x) * fracW, y: (pr1.y - pr0.y) * fracW };
            let vY = { x: (pr2.x - pr0.x) * fracH, y: (pr2.y - pr0.y) * fracH };

            let transform = `matrix(${vX.x}, ${vX.y}, ${vY.x}, ${vY.y}, ${pr0.x}, ${pr0.y})`;
            let patId = `pat-${state.profile}-dyn-${idx}`;

            html += `<defs><pattern id="${patId}" width="1" height="1" patternUnits="userSpaceOnUse" patternTransform="${transform}">`;
            html += profilePatterns[state.profile];
            html += `</pattern></defs>`;

            html += `<polygon points="${ptsStr}" fill="url(#${patId})" pointer-events="none" />`;

            // Draw physical 3D corrugated fascia board on the eave (p0 to p1)
            if (physD > 0) {
                let waves = Math.ceil(distW / physW);
                let eave3D = [];
                for(let i=0; i<=waves*2; i++) {
                    let t = i / (waves*2);
                    if (t > 1) t = 1;
                    let p = {
                        x: p0.x + t*(p1.x-p0.x),
                        y: p0.y + t*(p1.y-p0.y),
                        z: p0.z + t*(p1.z-p0.z)
                    };
                    if (i%2 === 1) p.y -= physD; // corrugation drop
                    eave3D.push(p);
                }

                let edgePts2D = eave3D.map(p => project(p, scale, cx, cy));
                let pathStr = `M ${edgePts2D[0].x},${edgePts2D[0].y} `;
                for(let i=1; i<edgePts2D.length; i++) {
                    pathStr += `L ${edgePts2D[i].x},${edgePts2D[i].y} `;
                }

                let fasciaDrop = physD + 0.05; // Base fascia drop
                let p1Fascia = project({x: p1.x, y: p1.y - fasciaDrop, z: p1.z}, scale, cx, cy);
                let p0Fascia = project({x: p0.x, y: p0.y - fasciaDrop, z: p0.z}, scale, cx, cy);

                pathStr += `L ${p1Fascia.x},${p1Fascia.y} L ${p0Fascia.x},${p0Fascia.y} Z`;

                let fasciaColor = shadeColor(state.color, -30);
                html += `<path d="${pathStr}" fill="${fasciaColor}" stroke="#111" stroke-width="0.5"/>`;
            }
        }
    });

    labels.forEach(l => {
        let pr1 = project(l.p1, scale, cx, cy);
        let pr2 = project(l.p2, scale, cx, cy);
        let midX = (pr1.x + pr2.x) / 2;
        let midY = (pr1.y + pr2.y) / 2;

        // Draw dimension line
        html += `<line x1="${pr1.x}" y1="${pr1.y}" x2="${pr2.x}" y2="${pr2.y}" class="dim-line" />`;
        // Draw text label
        // small circle at midpoint for background contrast
        html += `<circle cx="${midX + l.xOff}" cy="${midY + l.yOff}" r="12" fill="var(--surface-alt)" opacity="0.8"/>`;
        html += `<text x="${midX + l.xOff}" y="${midY + l.yOff + 4}" class="dim-text">${l.text}</text>`;
    });

    svg.innerHTML = html;

    updateLayoutDiagram();
}

function getShapeHeightAtX(x, shape, baseW, h, topW) {
    if (x <= 0 || x >= baseW) return 0;
    if (shape === 'rect') return h;
    if (shape === 'triangle') {
        if (x <= baseW / 2) return h * 2 * x / baseW;
        return h * 2 * (baseW - x) / baseW;
    }
    if (shape === 'trapezoid') {
        let sideW = (baseW - topW) / 2;
        if (sideW <= 0) return h;
        if (x <= sideW) return h * x / sideW;
        if (x >= baseW - sideW) return h * (baseW - x) / sideW;
        return h;
    }
    return h;
}

function getMaxShapeHeightInRange(xLeft, xRight, shape, baseW, h, topW) {
    if (shape === 'rect') return h;
    let effL = Math.max(0, Math.min(baseW, xLeft));
    let effR = Math.max(0, Math.min(baseW, xRight));
    if (effR <= effL) return 0;

    let heights = [
        getShapeHeightAtX(effL, shape, baseW, h, topW),
        getShapeHeightAtX(effR, shape, baseW, h, topW),
    ];

    if (shape === 'triangle') {
        let apexX = baseW / 2;
        if (effL <= apexX && apexX <= effR) {
            heights.push(h);
        }
    } else if (shape === 'trapezoid') {
        let sideW = (baseW - topW) / 2;
        let x1 = sideW;
        let x2 = baseW - sideW;
        if ((effL <= x1 && x1 <= effR) || (effL <= x2 && x2 <= effR) || (effL <= x1 && effR >= x2)) {
            heights.push(h);
        }
    }

    return Math.max(...heights);
}


function computeSlopeArea(shape, baseW, h, topW) {
    if (shape === 'rect') return baseW * h;
    if (shape === 'triangle') return (baseW * h) / 2;
    if (shape === 'trapezoid') return ((baseW + topW) / 2) * h;
    return baseW * h;
}

// --- Раскладка листов (синхронизировано с main/geometry.py) ---

function normalizeOffset(offset, sheetW) {
    if (sheetW <= 0) return 0;
    let offsetM = offset % sheetW;
    if (offsetM > 0) offsetM -= sheetW;
    else if (offsetM === 0 && offset < 0) offsetM = 0;
    return offsetM;
}

// ── Ограничения длины листа для МЧ (синхронизировано с geometry.py) ──────────
const MC_TILE_MIN_LENGTH   = 0.88;
const MC_TILE_PERIOD       = 0.35;
const MC_FORBIDDEN_START_0 = 1.08;
const MC_FORBIDDEN_END_0   = 1.14;
const MC_NEXT_VALID_0      = 1.15;

function isForbiddenMcLength(length) {
    if (length < MC_TILE_MIN_LENGTH) return true;
    const offset = length - MC_FORBIDDEN_START_0;
    if (offset < 0) return false;
    const k = Math.floor(offset / MC_TILE_PERIOD);
    const fzStart = MC_FORBIDDEN_START_0 + k * MC_TILE_PERIOD;
    const fzEnd   = MC_FORBIDDEN_END_0   + k * MC_TILE_PERIOD;
    return length >= fzStart && length <= fzEnd + 1e-6;
}

function snapToValidMcLength(length) {
    if (length < MC_TILE_MIN_LENGTH) return MC_TILE_MIN_LENGTH;
    const offset = length - MC_FORBIDDEN_START_0;
    if (offset < 0) return length;
    const k = Math.floor(offset / MC_TILE_PERIOD);
    const fzStart = MC_FORBIDDEN_START_0 + k * MC_TILE_PERIOD;
    const fzEnd   = MC_FORBIDDEN_END_0   + k * MC_TILE_PERIOD;
    if (length >= fzStart && length <= fzEnd + 1e-6) {
        return MC_NEXT_VALID_0 + k * MC_TILE_PERIOD;
    }
    return length;
}

function getPolygonVertices(shape, w, h, topW) {
    if (shape === 'rect') {
        return [{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];
    }
    if (shape === 'triangle') {
        return [{x:0,y:0},{x:w/2,y:h},{x:w,y:0}];
    }
    if (shape === 'trapezoid') {
        let sideW = (w - topW) / 2;
        return [{x:0,y:0},{x:sideW,y:h},{x:sideW+topW,y:h},{x:w,y:0}];
    }
    return [{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];
}

function getEdgeLabels(shape, w, h, topW) {
    let verts = getPolygonVertices(shape, w, h, topW);
    let edges = [];
    for (let i = 0; i < verts.length; i++) {
        let v1 = verts[i], v2 = verts[(i + 1) % verts.length];
        let dx = v2.x - v1.x, dy = v2.y - v1.y;
        edges.push({
            index: i + 1,
            x1: v1.x, y1: v1.y, x2: v2.x, y2: v2.y,
            length: Math.sqrt(dx * dx + dy * dy),
        });
    }
    let angles = [];
    for (let i = 0; i < verts.length; i++) {
        let prev = verts[(i - 1 + verts.length) % verts.length];
        let cur = verts[i], next = verts[(i + 1) % verts.length];
        let ax = prev.x - cur.x, ay = prev.y - cur.y;
        let bx = next.x - cur.x, by = next.y - cur.y;
        let dot = ax * bx + ay * by;
        let la = Math.sqrt(ax * ax + ay * ay) || 1;
        let lb = Math.sqrt(bx * bx + by * by) || 1;
        let cosA = Math.max(-1, Math.min(1, dot / (la * lb)));
        angles.push({ x: cur.x, y: cur.y, degrees: Math.acos(cosA) * 180 / Math.PI });
    }
    return { edges, angles };
}

function usefulRectAreaInColumn(xLeft, xRight, yBottom, yTop, shape, baseW, h, topW) {
    if (xRight <= xLeft || yTop <= yBottom) return 0;
    let steps = 16, useful = 0;
    let dx = (xRight - xLeft) / steps;
    for (let i = 0; i < steps; i++) {
        let x = xLeft + (i + 0.5) * dx;
        let polyH = getShapeHeightAtX(x, shape, baseW, h, topW);
        useful += dx * Math.max(0, Math.min(yTop, polyH) - yBottom);
    }
    return useful;
}

function computeSheetLayout(slope, sheetW, sheetMaxL, fullSheetW, snapMc) {
    let w = slope.w, h = slope.h, shape = slope.shape || 'rect';
    let topW = slope.topWidth || 0;
    // offset всегда 0 — смещение убрано из UI
    if (!fullSheetW) fullSheetW = sheetW;
    if (!snapMc) snapMc = false;

    if (w <= 0 || h <= 0 || sheetW <= 0) {
        return { columns: [], slopeArea: 0, figureArea: 0, slopeLength: 0,
                 totalSheets: 0, totalSheetsArea: 0, fullSheetsArea: 0, usefulSheetsArea: 0, wastePercent: 0,
                 geometry: { edges: [], angles: [] } };
    }

    // Если МЧ — убедимся что сама макс. длина не попадает в запрещённую зону
    if (snapMc) sheetMaxL = snapToValidMcLength(sheetMaxL);

    let slopeArea = computeSlopeArea(shape, w, h, topW);
    let columns = [], totalSheets = 0, totalSheetsArea = 0, fullSheetsArea = 0, usefulSheetsArea = 0;

    // Столбцы справа налево: лист №1 у правого края, обрезок — слева
    let colIndex = 1;
    for (let currX = w; currX > 1e-9; currX -= sheetW) {
        let colRight = currX, colLeft = currX - sheetW;
        let effLeft = Math.max(0, colLeft), effRight = Math.min(w, colRight);
        let colWidth = effRight - effLeft;
        if (colWidth <= 1e-9) continue;

        let maxH = getMaxShapeHeightInRange(colLeft, colRight, shape, w, h, topW);
        if (maxH <= 0) continue;


        let sheets = [], currentH = 0, colSheetCount = 0;
        while (currentH < maxH - 1e-9) {
            let remain = maxH - currentH;
            let sheetH = Math.min(sheetMaxL, remain);
            // Снаппинг длины для МЧ
            if (snapMc) {
                sheetH = snapToValidMcLength(sheetH);
                sheetH = Math.min(sheetH, remain); // не превышаем остаток
            }
            let useful = usefulRectAreaInColumn(effLeft, effRight, currentH, currentH + sheetH, shape, w, h, topW);
            sheets.push({ yBottom: currentH, height: sheetH, usefulArea: useful });
            totalSheets++;
            colSheetCount++;
            // Полная площадь листа — полная ширина листа × высота
            totalSheetsArea += sheetW * sheetH;          // рабочая площадь (для отходов)
            fullSheetsArea  += fullSheetW * sheetH;       // полная площадь листов
            usefulSheetsArea += useful;
            currentH += sheetH;
        }
        columns.push({ index: colIndex, xStart: colLeft, xEnd: colRight, width: colWidth, maxHeight: maxH, sheetCount: colSheetCount, sheets });
        colIndex++;
    }

    let wastePercent = totalSheetsArea > 0
        ? Math.max(0, (totalSheetsArea - usefulSheetsArea) / totalSheetsArea * 100) : 0;

    let slopeLength = h;
    if (shape === 'triangle') slopeLength = Math.sqrt((w / 2) ** 2 + h ** 2);

    return {
        columns, slopeArea, figureArea: slopeArea, slopeLength,
        totalSheets, totalSheetsArea, fullSheetsArea, usefulSheetsArea, wastePercent,
        geometry: getEdgeLabels(shape, w, h, topW),
    };
}




function meterToSvg(mx, my, scale, svgHeight) {
    return { x: mx * scale, y: svgHeight - my * scale };
}

let layoutView = { base: null, minZoom: 1, maxZoom: 5 };

function fitToBox(svg, minX, minY, maxX, maxY, padding) {
    padding = padding || 60;
    let boxW = maxX - minX || 1;
    let boxH = maxY - minY || 1;
    let vbW = boxW + padding * 2;
    let vbH = boxH + padding * 2;
    layoutView.base = { x: minX - padding, y: minY - padding, w: vbW, h: vbH };
    svg.setAttribute('viewBox', `${layoutView.base.x} ${layoutView.base.y} ${vbW} ${vbH}`);
}

function zoomLayoutWheel(svg, clientX, clientY, deltaY) {
    if (!layoutView.base) return;
    let vb = svg.viewBox.baseVal;
    let rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    let sx = (clientX - rect.left) / rect.width;
    let sy = (clientY - rect.top) / rect.height;
    let svgX = vb.x + sx * vb.width;
    let svgY = vb.y + sy * vb.height;

    let factor = deltaY > 0 ? 1.12 : 0.88;
    let newW = vb.width * factor;
    let newH = vb.height * factor;

    let minW = layoutView.base.w / layoutView.maxZoom;
    let maxW = layoutView.base.w / layoutView.minZoom;
    newW = Math.max(minW, Math.min(maxW, newW));
    newH = newW * (layoutView.base.h / layoutView.base.w);

    let newX = svgX - sx * newW;
    let newY = svgY - sy * newH;
    svg.setAttribute('viewBox', `${newX} ${newY} ${newW} ${newH}`);
}

function initLayoutZoom() {
    let wrap = document.querySelector('.layout-canvas-wrap');
    let svg = document.getElementById('layout-preview-svg');
    if (!wrap || !svg || wrap.dataset.zoomInit) return;
    wrap.dataset.zoomInit = '1';
    wrap.addEventListener('wheel', (e) => {
        e.preventDefault();
        zoomLayoutWheel(svg, e.clientX, e.clientY, e.deltaY);
    }, { passive: false });
}

function fmtM(v) {
    if (Math.abs(v - Math.round(v)) < 0.005) return String(Math.round(v));
    return parseFloat(v.toFixed(2)).toString();
}

function renderLayoutStats(stats) {
    let panel = document.getElementById('layout-stats');
    if (!panel) return;
    let wasteColor = stats.wastePercent > 15 ? 'color:#ef4444;font-weight:600;' : '';
    panel.innerHTML = `
        <h4 style="margin:0 0 12px;font-size:14px;">Статистика раскладки</h4>
        <div class="layout-stat-row"><span>Длина ската, м</span><span>${fmtM(stats.slopeLength)}</span></div>
        <div class="layout-stat-row"><span>Площадь ската, м²</span><span>${fmtM(stats.slopeArea)}</span></div>
        <div class="layout-stat-row"><span>Площадь фигуры, м²</span><span>${fmtM(stats.figureArea)}</span></div>
        <div class="layout-stat-row"><span>Полная площ. листов, м²</span><span>${fmtM(stats.totalSheetsArea)}</span></div>
        <div class="layout-stat-row"><span>Полезная площ. листов, м²</span><span>${fmtM(stats.usefulSheetsArea)}</span></div>
        <div class="layout-stat-row"><span>Процент отходов, %</span><span style="${wasteColor}">${fmtM(stats.wastePercent)}</span></div>
    `;
}

function updateLayoutDiagram() {
    const svg = document.getElementById('layout-preview-svg');
    if (!svg) return;

    let slope = state.slopes.find(s => s.id === state.activeSlopeId);
    if (!slope) return;

    const scale = 50;
    let config = getProfileConfig();
    const sheetW = config.workingWidth;   // рабочая ширина (для раскладки)
    const fullSheetW = (PROFILE_CONFIG[state.profile] && PROFILE_CONFIG[state.profile].fullWidth)
        ? PROFILE_CONFIG[state.profile].fullWidth
        : sheetW;
    const snapMc = (PROFILE_CONFIG[state.profile] && PROFILE_CONFIG[state.profile].snapMc) || false;

    let sheetMaxL = slope.maxLength || config.maxLength;
    if (sheetMaxL <= 0) sheetMaxL = 3.25;

    let shape = slope.shape || 'rect';
    let topW = slope.topWidth || 0;
    let svgH = slope.h * scale;
    let svgW = slope.w * scale;

    let layout = computeSheetLayout(slope, sheetW, sheetMaxL, fullSheetW, snapMc);

    currentSlopeStats = {
        slopeArea: layout.slopeArea,
        totalSheetsArea: layout.totalSheetsArea,
        fullSheetsArea: layout.fullSheetsArea,
        usefulSheetsArea: layout.usefulSheetsArea,
        wastePercent: layout.wastePercent,
        slopeLength: layout.slopeLength,
        figureArea: layout.figureArea,
    };
    renderLayoutStats(currentSlopeStats);

    // Полигон ската в SVG-координатах
    let verts = getPolygonVertices(shape, slope.w, slope.h, topW);
    let polyPoints = verts.map(v => {
        let p = meterToSvg(v.x, v.y, scale, svgH);
        return `${p.x},${p.y}`;
    }).join(' ');

    let html = `<defs>
        <pattern id="grid-pattern" width="${scale}" height="${scale}" patternUnits="userSpaceOnUse">
            <path d="M ${scale} 0 L 0 0 0 ${scale}" fill="none" stroke="#d0d5e0" stroke-width="0.5"/>
        </pattern>
        <pattern id="waste-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="#e8a0a0" stroke-width="1.5"/>
        </pattern>
        <clipPath id="slope-clip"><polygon points="${polyPoints}" /></clipPath>
        <mask id="waste-mask">
            <rect x="${-500}" y="${-500}" width="2000" height="2000" fill="white"/>
            <polygon points="${polyPoints}" fill="black"/>
        </mask>
    </defs>`;

    let gridPad = scale * 2;
    html += `<rect x="${-gridPad}" y="${-gridPad}" width="${svgW + gridPad * 2}" height="${svgH + gridPad * 2}" fill="url(#grid-pattern)" />`;

    let minSvgX = 0, maxSvgX = svgW, minSvgY = 0, maxSvgY = svgH;

    // Полные листы — без обрезки (видно что выходит за контур)
    // Монтаж справа налево: зеркалим X-координаты столбцов
    const totalCols = layout.columns.length;
    layout.columns.forEach((col, idx) => {
        // Зеркалим: правый край ската — начало (столбец 1)
        let mirroredX = svgW - (col.xStart + sheetW) * scale;
        let colSvgX = mirroredX;
        let colSvgW = sheetW * scale;
        let colNum = totalCols - idx; // нумерация: правый = 1

        col.sheets.forEach(sheet => {
            let sheetSvgY = svgH - (sheet.yBottom + sheet.height) * scale;
            let sheetSvgH = sheet.height * scale;
            html += `<rect x="${colSvgX}" y="${sheetSvgY}" width="${colSvgW}" height="${sheetSvgH}" fill="#fff" stroke="#555" stroke-width="1" />`;
            if (sheetSvgH > 14) {
                html += `<text x="${colSvgX + colSvgW / 2}" y="${sheetSvgY + sheetSvgH / 2}" fill="#b91c1c" font-size="9" font-family="sans-serif" text-anchor="middle" dominant-baseline="middle">${fmtM(sheet.height)}</text>`;
            }
            minSvgX = Math.min(minSvgX, colSvgX);
            maxSvgX = Math.max(maxSvgX, colSvgX + colSvgW);
        });

        html += `<text x="${colSvgX + colSvgW / 2}" y="${svgH + 16}" fill="#c0392b" font-size="10" font-family="sans-serif" font-weight="600" text-anchor="middle">${colNum}</text>`;
    });


    // Штриховка отходов
    html += `<rect x="${minSvgX - 50}" y="${-50}" width="${maxSvgX - minSvgX + 100}" height="${maxSvgY + 100}" fill="url(#waste-hatch)" mask="url(#waste-mask)" opacity="0.7"/>`;

    // Заливка полезной зоны
    html += `<polygon points="${polyPoints}" fill="#f3f4f6" fill-opacity="0.45" stroke="none" />`;

    // Контур ската
    html += `<polygon points="${polyPoints}" fill="none" stroke="#000" stroke-width="3" stroke-linejoin="round" />`;

    // Обводка листов поверх заливки (клипируется)
    html += `<g clip-path="url(#slope-clip)">`;
    layout.columns.forEach(col => {
        let colSvgX = col.xStart * scale, colSvgW = sheetW * scale;
        col.sheets.forEach(sheet => {
            let sy = svgH - (sheet.yBottom + sheet.height) * scale;
            let sh = sheet.height * scale;
            html += `<rect x="${colSvgX}" y="${sy}" width="${colSvgW}" height="${sh}" fill="none" stroke="#444" stroke-width="0.8" />`;
        });
    });
    html += `</g>`;

    // Красные точки в вершинах
    verts.forEach(v => {
        let p = meterToSvg(v.x, v.y, scale, svgH);
        html += `<circle cx="${p.x}" cy="${p.y}" r="4" fill="#c0392b" stroke="#fff" stroke-width="1" />`;
    });

    // ── Подписи на рёбрах: длина ребра + количество листов в ближайшем столбце ──
    let cxM = verts.reduce((s, v) => s + v.x, 0) / verts.length;
    let cyM = verts.reduce((s, v) => s + v.y, 0) / verts.length;

    layout.geometry.edges.forEach(edge => {
        // Имя ребра по позиции
        let isBottom = Math.abs(edge.y1) < 0.01 && Math.abs(edge.y2) < 0.01;
        let isTop    = Math.abs(edge.y1 - slope.h) < 0.01 && Math.abs(edge.y2 - slope.h) < 0.01;

        // Ищем, сколько листов в столбце, ближайшем к этому ребру
        let edgeMidX = (edge.x1 + edge.x2) / 2;
        let colForEdge = layout.columns.reduce((best, col) => {
            let colMid = (col.xStart + col.xStart + sheetW) / 2;
            if (!best || Math.abs(colMid - edgeMidX) < Math.abs((best.xStart + best.xStart + sheetW) / 2 - edgeMidX))
                return col;
            return best;
        }, null);
        let sheetCountLabel = colForEdge ? colForEdge.sheetCount : '';

        let label = `${fmtM(edge.length)}`;
        if (!isBottom && !isTop && sheetCountLabel) label += ` (${sheetCountLabel})`;

        let mx = (edge.x1 + edge.x2) / 2, my = (edge.y1 + edge.y2) / 2;
        let dx = mx - cxM, dy = my - cyM;
        let len = Math.sqrt(dx * dx + dy * dy) || 1;
        let ox = dx / len * 0.45, oy = dy / len * 0.45;
        let p = meterToSvg(mx + ox, my + oy, scale, svgH);

        // Поворот текста вдоль ребра для диагональных рёбер
        if (!isBottom && !isTop) {
            let edgeDx = edge.x2 - edge.x1, edgeDy = -(edge.y2 - edge.y1); // SVG: y инвертирован
            let ang = Math.atan2(edgeDy, edgeDx) * 180 / Math.PI;
            if (ang < -90 || ang > 90) ang += 180;
            html += `<text x="${p.x}" y="${p.y}" fill="#333" font-size="9" font-family="sans-serif" text-anchor="middle" dominant-baseline="middle" transform="rotate(${ang}, ${p.x}, ${p.y})">${label}</text>`;
        } else {
            // Горизонтальное ребро — метка снаружи (ниже/выше)
            let pyOff = isBottom ? 14 : -10;
            // Для основания добавляем "длина карниза", для верха — "длина конька"
            let edgeName = isBottom ? 'карниз' : (isTop ? 'конёк' : '');
            html += `<text x="${p.x}" y="${p.y + pyOff}" fill="#333" font-size="9" font-family="sans-serif" text-anchor="middle">${label}${edgeName ? ' — ' + edgeName : ''}</text>`;
        }
    });

    // ── Углы в нижних углах ─────────────────────────────────────────────
    layout.geometry.angles.forEach((angle, idx) => {
        if (Math.abs(angle.degrees - 90) < 2) return; // прямые углы не показываем
        let p = meterToSvg(angle.x, angle.y, scale, svgH);
        // Смещаем текст чуть внутрь фигуры
        let offX = angle.x < slope.w / 2 ? 16 : -16;
        let offY = angle.y < slope.h / 2 ? -16 : 10;
        html += `<text x="${p.x + offX}" y="${p.y + offY}" fill="#444" font-size="9" font-family="sans-serif" text-anchor="middle">${fmtM(angle.degrees)}°</text>`;
    });

    svg.innerHTML = html;
    fitToBox(svg, minSvgX - 50, -50, maxSvgX + 50, maxSvgY + 60, 50);
}


function toggleUteplitelInput() {
    const chk = document.getElementById('chk-uteplitel');
    const extra = document.getElementById('uteplitel-extra');
    if (extra) extra.style.display = chk.checked ? 'block' : 'none';
}

function toggleSofitInput() {
    const chk = document.getElementById('chk-sofit');
    const extra = document.getElementById('sofit-extra');
    if (extra) extra.style.display = chk.checked ? 'block' : 'none';
}

function updateStateFromInputs() {
    state.dimensions = {};
    const fields = dimensionsConfig[state.roofType];
    fields.forEach(field => {
        const val = parseFloat(document.getElementById(`dim-${field.id}`).value) || 0;
        state.dimensions[field.id] = val;
    });
    state.dimensions.valley_length = parseFloat(document.getElementById('dim-valley-length')?.value) || 0;
    state.dimensions.pipe_count = parseInt(document.getElementById('dim-pipe-count')?.value, 10) || 0;

    state.options.uteplitel = document.getElementById('chk-uteplitel').checked;
    state.options.uteplitel_thickness = parseFloat(document.getElementById('uteplitel-thickness')?.value) || 150;
    state.options.sofit = document.getElementById('chk-sofit').checked;
    state.options.sofit_overhang = parseFloat(document.getElementById('sofit-overhang')?.value) || 0.5;
    state.options.stropila = document.getElementById('chk-stropila').checked;
}

// --- Floating Window Drag Logic ---
let isDragging = false;
let currentX;
let currentY;
let initialX;
let initialY;
let xOffset = 0;
let yOffset = 0;

document.addEventListener("DOMContentLoaded", () => {
    const floatWin = document.getElementById("floating-svg-window");
    const header = document.getElementById("floating-svg-header");

    if (header && floatWin) {
        header.addEventListener("mousedown", dragStart, false);
        document.addEventListener("mouseup", dragEnd, false);
        document.addEventListener("mousemove", drag, false);

        header.addEventListener("touchstart", dragStart, { passive: false });
        document.addEventListener("touchend", dragEnd, false);
        document.addEventListener("touchmove", drag, { passive: false });

        function dragStart(e) {
            if (getComputedStyle(floatWin).position === "static") return;
            const clientX = e.type === "touchstart" ? e.touches[0].clientX : e.clientX;
            const clientY = e.type === "touchstart" ? e.touches[0].clientY : e.clientY;
            initialX = clientX - xOffset;
            initialY = clientY - yOffset;
            if (header.contains(e.target) || e.target === header) {
                isDragging = true;
            }
        }

        function dragEnd(e) {
            initialX = currentX;
            initialY = currentY;
            isDragging = false;
        }

        function drag(e) {
            if (isDragging) {
                e.preventDefault();
                const clientX = e.type === "touchmove" ? e.touches[0].clientX : e.clientX;
                const clientY = e.type === "touchmove" ? e.touches[0].clientY : e.clientY;
                currentX = clientX - initialX;
                currentY = clientY - initialY;
                xOffset = currentX;
                yOffset = currentY;
                setTranslate(currentX, currentY, floatWin);
            }
        }

        function setTranslate(xPos, yPos, el) {
            el.style.transform = `translate3d(${xPos}px, ${yPos}px, 0)`;
        }
    }

    filterAndRenderProfiles();
    initLayoutZoom();
    updateHeaderCartCount();
});

function updateStepsNav(stepNum) {
    const stepMap = { 1: 1, 2: 2, 3: 3, 'accessories': 4, 4: 5 };
    const currentNum = stepMap[stepNum] || 1;
    document.querySelectorAll('.step-indicator').forEach(el => {
        const num = parseInt(el.dataset.step);
        if (num === currentNum) {
            el.classList.add('active');
            el.classList.remove('completed');
        } else if (num < currentNum) {
            el.classList.remove('active');
            el.classList.add('completed');
        } else {
            el.classList.remove('active', 'completed');
        }
    });
}

function revealStep(stepNum) {
    let step = document.getElementById(`step-${stepNum}`);
    if (step) {
        updateStepsNav(stepNum);

        // При переходе к шагу 3 — пересчитываем скаты с актуальными размерами
        if (stepNum === 3) {
            updateStateFromInputs();
            initSlopes();
            renderSlopesSettings();
            updateLayoutDiagram();
        }
        // При переходе к доборным элементам — загружаем список
        if (stepNum === 'accessories') {
            loadAccessoryRequirements();
        }

        step.classList.add('active');
        setTimeout(() => {
            const yOffset = -96;
            const y = step.getBoundingClientRect().top + window.pageYOffset + yOffset;
            window.scrollTo({top: y, behavior: 'smooth'});
        }, 150);
    }
}


// ============================================================
// ДОБОРНЫЕ ЭЛЕМЕНТЫ
// ============================================================


let accessoryRequirements = {};

function buildRoofPayload() {
    return {
        roof_type: state.roofType,
        material: state.material,
        profile: state.profile,
        thickness: state.thickness,
        color_name: state.colorName,
        dimensions: state.dimensions,
        options: state.options,
        slopes: state.slopes.map(s => ({ w: s.w, h: s.h, maxLength: s.maxLength, offset: s.offset, shape: s.shape, topWidth: s.topWidth }))
    };
}

// На GitHub Pages используем ту же раскладку листов, что и на чертеже ската.
function calculateMaterials(payload) {
    const profile = allProfilesData[payload.profile];
    const options = payload.options;
    let area = 0;
    let count = 0;
    let workingArea = 0;
    let fullArea = 0;
    let usefulArea = 0;
    for (const slope of payload.slopes) {
        const length = Math.min(profile.max_length, Math.max(profile.min_length, slope.maxLength));
        const layout = computeSheetLayout(
            slope, profile.working_width, length, profile.full_width, profile.snap_mc
        );
        area += layout.slopeArea;
        count += layout.totalSheets;
        workingArea += layout.totalSheetsArea;
        fullArea += layout.fullSheetsArea;
        usefulArea += layout.usefulSheetsArea;
    }

    const accessories = calculateAccessories(payload.roof_type, payload.dimensions);
    const waste = workingArea ? (workingArea - usefulArea) / workingArea * 100 : 0;
    const insulation = options.uteplitel
        ? Number((area * ((options.uteplitel_thickness || 150) / 1000)).toFixed(2))
        : 0;
    const soffits = options.sofit ? Math.sqrt(area) * 4 * (options.sofit_overhang || 0.5) : 0;
    return {
        area: Number(area.toFixed(2)),
        sheets_count: count,
        total_sheets_area: Number(workingArea.toFixed(2)),
        full_sheets_area: Number(fullArea.toFixed(2)),
        useful_sheets_area: Number(usefulArea.toFixed(3)),
        waste_percent: Number(waste.toFixed(1)),
        accessories_count: Object.values(accessories).reduce((sum, item) => sum + (item.pieces || 0), 0),
        accessory_requirements: accessories,
        insulation_packs: Math.ceil(insulation / 0.3),
        insulation_volume_m3: insulation,
        sofit_area: Number(soffits.toFixed(2)),
        stropila_enabled: Boolean(options.stropila),
        stropila_area: options.stropila ? Number(area.toFixed(2)) : 0,
        profile_name: profile.name,
        thickness: Number(payload.thickness || 0.45)
    };
}

function calculateAccessories(type, dimensions) {
    const measure = key => Math.max(0, Number(dimensions[key]) || 0);
    const width = measure('w');
    const side = measure('w2');
    const height = measure('h1');
    const back = measure('h2');
    const top = measure('w_kon');
    const pipes = Math.floor(measure('pipe_count'));
    let eaves = 0;
    let ridge = 0;
    let verges = 0;
    switch (type) {
        case 'odnoskat':
            eaves = width;
            verges = 2 * height;
            break;
        case 'dvuskat':
            eaves = 2 * width;
            verges = 2 * (height + back);
            ridge = width;
            break;
        case 'valm':
            eaves = 2 * width;
            ridge = top + 4 * Math.hypot((width - top) / 2, height);
            break;
        case 'shatr':
            eaves = 2 * (width + side);
            ridge = 4 * (Math.hypot(width / 2, height) + Math.hypot(side / 2, back));
            break;
        case 'mansard':
            eaves = 4 * width;
            verges = 4 * (height + back);
            ridge = width;
            break;
    }

    // У двухметровой планки рабочая длина с учётом нахлёста составляет 1,9 м.
    function strips(length) {
        const pieces = Math.ceil((length - 1e-9) / 1.9);
        return { length_m: Number(length.toFixed(2)), pieces, purchase_length_m: pieces * 2 };
    }
    const valley = strips(measure('valley_length'));
    return {
        planka_karniznaya: strips(eaves),
        doska_vetrovaya: strips(verges),
        konek_dvuskatny: strips(ridge),
        endova_vnutrennyaya: valley,
        endova_verhnyaya: valley,
        planka_figurnaya_endova_verhnyaya: valley,
        modul_obhoda_truby: {
            pieces: pipes, unit: 'шт.', piece_length_m: 1.183,
            purchase_length_m: Number((pipes * 1.183).toFixed(3))
        },
        notes: ['Суммарную длину ендов и количество труб нужно задать вручную: текущая геометрия скатов не определяет их автоматически. Модуль — один на трубу.']
    };
}


function loadAccessoryRequirements() {
    updateStateFromInputs();
    accessoryRequirements = calculateAccessories(state.roofType, state.dimensions);
    renderAccessoryRequirements();
    renderAccessories();
}

function renderAccessoryRequirements() {
    const container = document.getElementById('accessory-requirements');
    if (!container) return;
    const labels = {
        planka_karniznaya: 'Планка карнизная',
        doska_vetrovaya: 'Планка торцевая / ветровая',
        konek_dvuskatny: 'Коньковая планка',
        endova_vnutrennyaya: 'Ендова нижняя',
        endova_verhnyaya: 'Ендова верхняя',
        planka_figurnaya_endova_verhnyaya: 'Ендова фигурная верхняя',
        modul_obhoda_truby: 'Модуль обхода трубы',
    };
    const rows = Object.entries(accessoryRequirements).map(([type, item]) => {
        if (!item || !item.pieces) return '';
        const measurement = item.length_m !== undefined ? ` • ${item.length_m} м по кровле` : '';
        const purchase = item.purchase_length_m !== undefined ? ` (${item.purchase_length_m} м закупки)` : '';
        return `<div class="acc-rec-row">
            <div class="acc-rec-info">
                <span class="acc-rec-title">${labels[type] || type}${measurement}</span>
            </div>
            <div class="acc-rec-val">
                ${item.pieces} ${item.unit || 'шт.'}${purchase}
            </div>
        </div>`;
    }).join('');
    const note = (accessoryRequirements.notes || []).join(' ');
    container.innerHTML = `<h4>Автоматический расчёт объёмов по размерам крыши</h4><div class="acc-rec-list">${rows || '<p>Для этого типа крыши доборные планки не определены.</p>'}</div><p class="accessory-calc-note">Для планок 2 м учтён нахлёст 0,1 м: полезная длина 1,9 м, количество округлено вверх. ${note}</p>`;
}

function getAccessoryMaxLinearMeters(acc) {
    if (!acc) return 1000;
    const req = accessoryRequirements[acc.product_type];
    if (req && req.purchase_length_m > 0) {
        return req.purchase_length_m;
    }
    if (req && req.length_m > 0) {
        return req.length_m;
    }
    const dim = state.dimensions || {};
    const w = parseFloat(dim.w) || 0;
    const h1 = parseFloat(dim.h1) || 0;
    const h2 = parseFloat(dim.h2) || 0;
    const w2 = parseFloat(dim.w2) || 0;
    const w_kon = parseFloat(dim.w_kon) || 0;
    const valley = parseFloat(dim.valley_length) || 0;
    const roofMax = Math.round(((w + w2 + w_kon + valley) * 2 + (h1 + h2) * 4) * 10) / 10;
    return roofMax > 0 ? roofMax : 1000;
}

function extractColorToken(str) {
    if (!str || typeof str !== 'string') return null;
    const s = str.toLowerCase();
    const ralMatch = s.match(/ral\s*(\d{4})/i);
    if (ralMatch) {
        return 'ral_' + ralMatch[1];
    }
    if (s.includes('цинк') || s.includes('оцинк') || s.includes('оц.') || s.includes(' оц ')) {
        return 'zinc';
    }
    return null;
}

function doesAccessoryMatchRoofColor(accessory, roofColorName) {
    if (!roofColorName) return true;
    const roofToken = extractColorToken(roofColorName);
    if (!roofToken) return true;
    const accToken = extractColorToken(accessory.name);
    if (!accToken) return true; // универсальные доборы без привязки к цвету
    return accToken === roofToken;
}

function renderAccessories() {
    const container = document.getElementById('accessories-list');
    if (!container) return;

    // Фильтруем доборы по выбранному цвету крыши
    const filtered = accessoriesData.filter(acc => doesAccessoryMatchRoofColor(acc, state.colorName));
    const itemsToRender = filtered.length > 0 ? filtered : accessoriesData;

    // Группируем по типу продукта
    const grouped = {};
    itemsToRender.forEach(acc => {
        const key = acc.product_type_display;
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(acc);
    });

    let html = '';
    if (state.colorName) {
        html += `<div style="grid-column: 1 / -1; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 10px 14px; font-size: 13px; color: #7f1d1d; display: flex; align-items: center; gap: 8px;">
            <span>🎨</span>
            <span>Показаны доборные элементы под цвет вашей кровли: <strong>${state.colorName}</strong></span>
        </div>`;
    }
    for (const [typeName, items] of Object.entries(grouped)) {
        html += `<div class="accessories-group">
            <div class="accessories-group-title" onclick="this.parentElement.classList.toggle('open')">
                <div class="acc-title-left">
                    <span class="acc-toggle-icon">▶</span>
                    <span class="acc-group-name">${typeName}</span>
                </div>
                <span class="acc-count-badge">${items.length} поз.</span>
            </div>
            <div class="acc-group-body">`;
        items.forEach(acc => {
            const isLinear = !!acc.is_linear;
            const qtyUnit = acc.unit || (isLinear ? 'пог. м' : 'шт.');
            const minVal = isLinear ? 0.1 : 1;
            const maxVal = isLinear ? getAccessoryMaxLinearMeters(acc) : 100;
            const stepVal = isLinear ? 0.1 : 1;
            const req = accessoryRequirements[acc.product_type];
            let defaultVal = minVal;
            if (isLinear) {
                defaultVal = req && req.purchase_length_m > 0 ? req.purchase_length_m : (req && req.length_m > 0 ? req.length_m : minVal);
            } else {
                defaultVal = req && req.pieces > 0 ? req.pieces : minVal;
            }
            const qtyRow = `
                <div class="acc-qty-row" style="display:none;">
                    <label>Количество (${qtyUnit}):</label>
                    <input type="number" class="acc-qty" data-id="${acc.id}" data-linear="${isLinear ? 1 : 0}" value="${defaultVal}" min="${minVal}" max="${maxVal}" step="${stepVal}">
                </div>`;
            html += `
            <div class="accessory-item" data-acc-id="${acc.id}">
                <label class="accessory-checkbox">
                    <input type="checkbox" class="acc-check" data-id="${acc.id}" data-linear="${isLinear ? 1 : 0}" data-unit="${qtyUnit}">
                    <span class="acc-name">${acc.name}</span>
                    <span class="acc-unit-badge">по запросу</span>
                </label>
                ${qtyRow}
            </div>`;
        });
        html += `</div></div>`;
    }

    container.innerHTML = html;

    const updateAccessoryBadge = (itemEl) => {
        if (!itemEl) return;
        const chk = itemEl.querySelector('.acc-check');
        const qtyInput = itemEl.querySelector('.acc-qty');
        const badge = itemEl.querySelector('.acc-unit-badge');
        if (!chk || !badge) return;
        if (chk.checked) {
            const unit = chk.dataset.unit || 'шт.';
            const val = qtyInput ? qtyInput.value : '';
            badge.textContent = `+${val} ${unit}`;
            badge.classList.add('selected');
        } else {
            badge.textContent = 'по запросу';
            badge.classList.remove('selected');
        }
    };

    const clampInput = (input) => {
        const id = parseInt(input.dataset.id);
        const acc = accessoriesData.find(a => a.id === id);
        const isLinear = input.dataset.linear === '1';
        const minVal = isLinear ? 0.1 : 1;
        const maxVal = isLinear ? getAccessoryMaxLinearMeters(acc) : 100;
        let val = parseFloat(input.value);
        if (isNaN(val) || val < minVal) {
            val = minVal;
        } else if (val > maxVal) {
            val = maxVal;
        } else if (isLinear) {
            val = Math.round(val * 10) / 10;
        } else {
            val = Math.round(val);
        }
        input.value = val;
        updateAccessoryBadge(input.closest('.accessory-item'));
    };

    container.querySelectorAll('.acc-qty').forEach(input => {
        input.addEventListener('input', () => updateAccessoryBadge(input.closest('.accessory-item')));
        input.addEventListener('change', () => clampInput(input));
        input.addEventListener('blur', () => clampInput(input));
    });

    // Обработчики: показать/скрыть поле количества и обновить прирост объёма
    container.querySelectorAll('.acc-check').forEach(chk => {
        chk.addEventListener('change', (e) => {
            const itemEl = e.target.closest('.accessory-item');
            const row = itemEl.querySelector('.acc-qty-row');
            if (row) {
                row.style.display = e.target.checked ? 'flex' : 'none';
                if (e.target.checked) {
                    const acc = accessoriesData.find(item => item.id === parseInt(e.target.dataset.id));
                    const qtyInput = row.querySelector('.acc-qty');
                    const requirement = accessoryRequirements[acc?.product_type];
                    const isLinear = !!acc?.is_linear;
                    let suggested = requirement && (isLinear ? requirement.purchase_length_m : requirement.pieces);
                    if (suggested > 0) {
                        const minVal = isLinear ? 0.1 : 1;
                        const maxVal = isLinear ? getAccessoryMaxLinearMeters(acc) : 100;
                        if (isLinear) {
                            suggested = Math.max(minVal, Math.min(maxVal, Math.round(suggested * 10) / 10));
                        } else {
                            suggested = Math.max(minVal, Math.min(maxVal, Math.round(suggested)));
                        }
                        qtyInput.value = suggested;
                    }
                }
            }
            updateAccessoryBadge(itemEl);
        });
    });
}


function getSelectedAccessories() {
    const items = [];
    document.querySelectorAll('.acc-check:checked').forEach(chk => {
        const id = parseInt(chk.dataset.id);
        const isLinear = chk.dataset.linear === '1';
        const acc = accessoriesData.find(a => a.id === id);
        const qtyInput = document.querySelector(`.acc-qty[data-id="${id}"]`);

        if (isLinear) {
            const maxVal = getAccessoryMaxLinearMeters(acc);
            let quantity = parseFloat(qtyInput?.value);
            if (isNaN(quantity) || quantity < 0.1) quantity = 0.1;
            quantity = Math.max(0.1, Math.min(maxVal, Math.round(quantity * 10) / 10));
            items.push({ id, quantity });
        } else {
            let qty = parseFloat(qtyInput?.value);
            if (isNaN(qty) || qty < 1) qty = 1;
            qty = Math.max(1, Math.min(100, Math.round(qty)));
            items.push({ id, quantity: qty });
        }
    });
    return items;
}


async function calculateResults() {
    updateStateFromInputs();

    const payload = buildRoofPayload();

    try {
        const result = calculateMaterials(payload);
        accessoryRequirements = result.accessory_requirements;
        const selectedAccItems = getSelectedAccessories().map(({ id, quantity }) => {
            const item = accessoriesData.find(accessory => accessory.id === id);
            const max = item.is_linear ? 1000 : 100;
            return {
                id,
                name: item.name,
                product_type_display: item.product_type_display,
                unit: item.unit,
                quantity: Math.min(quantity, max)
            };
        });
        const accItemsHtml = selectedAccItems.map(item => `
            <div class="result-item">
                <span class="result-label">${item.product_type_display} — ${item.name}</span>
                <span class="result-value">${item.quantity} ${item.unit}</span>
            </div>`).join('');

        // Сохраняем сводку для прикрепления к форме обратной связи
        lastCalculationData = {
            roof_type: state.roofType,
            material: state.material,
            profile: state.profile,
            profile_name: result.profile_name,
            thickness: result.thickness || state.thickness,
            color_name: state.colorName || state.color,
            dimensions: state.dimensions,
            area: result.area,
            full_sheets_area: result.full_sheets_area,
            total_sheets_area: result.total_sheets_area,
            sheets_count: result.sheets_count,
            waste_percent: result.waste_percent,
            accessories_count: result.accessories_count,
            insulation_packs: result.insulation_packs,
            insulation_volume_m3: result.insulation_volume_m3,
            sofit_area: result.sofit_area,
            stropila_enabled: result.stropila_enabled,
            stropila_area: result.stropila_area,
            selected_accessories: selectedAccItems,
        };

        revealStep(4);

        const resProfileEl = document.getElementById('res-profile');
        if (resProfileEl) resProfileEl.innerText = result.profile_name || '—';

        const fullArea = result.full_sheets_area > 0 ? result.full_sheets_area : result.area;
        const totalVolEl = document.getElementById('result-total-volume');
        if (totalVolEl) totalVolEl.innerText = `${fullArea.toFixed(2)} м²`;
        const totalVolSubEl = document.getElementById('result-total-volume-sub');
        if (totalVolSubEl) totalVolSubEl.innerText = `${result.sheets_count} листов · кровля ${result.area.toFixed(2)} м²`;

        document.getElementById('res-area').innerText = `${result.area.toFixed(2)} м²`;

        const resFullAreaEl = document.getElementById('res-full-area');
        if (resFullAreaEl) {
            resFullAreaEl.innerText = `${fullArea.toFixed(2)} м²`;
        }

        document.getElementById('res-sheets').innerText = `${result.sheets_count} шт.`;

        const resWasteEl = document.getElementById('res-waste');
        if (resWasteEl) resWasteEl.innerText = `${result.waste_percent || 0}%`;

        const resThickEl = document.getElementById('res-thickness');
        if (resThickEl) {
            const thVal = result.thickness || state.thickness || 0.45;
            resThickEl.innerText = `${String(thVal).replace('.', ',')} мм`;
        }

        document.getElementById('res-accessories').innerText = result.accessories_count > 0 ? `${result.accessories_count} шт.` : '—';

        const resInsulationEl = document.getElementById('res-insulation');
        if (resInsulationEl) {
            if (result.insulation_packs > 0) {
                resInsulationEl.innerText = `${result.insulation_packs} уп. (${result.insulation_volume_m3} м³)`;
            } else {
                resInsulationEl.innerText = 'Не требуется';
            }
        }

        const sofitRow = document.getElementById('res-sofit-row');
        const sofitEl = document.getElementById('res-sofit');
        if (sofitRow && sofitEl) {
            if (result.sofit_area > 0) {
                sofitRow.style.display = 'flex';
                sofitEl.innerText = `${result.sofit_area.toFixed(2)} м²`;
            } else {
                sofitRow.style.display = 'none';
            }
        }

        const stropilaRow = document.getElementById('res-stropila-row');
        const stropilaEl = document.getElementById('res-stropila');
        if (stropilaRow && stropilaEl) {
            if (result.stropila_enabled) {
                stropilaRow.style.display = 'flex';
                stropilaEl.innerText = `Включена (на площадь ${result.stropila_area.toFixed(2)} м²)`;
            } else {
                stropilaRow.style.display = 'none';
            }
        }

        const resColorEl = document.getElementById('res-color');
        if (resColorEl) {
            const swatch = state.color ? `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${state.color};margin-right:6px;vertical-align:middle;border:1px solid #bbb;"></span>` : '';
            resColorEl.innerHTML = `${swatch}${state.colorName || state.color || '—'}`;
        }

        // Детализация объёмов доборных элементов
        const accDetailsEl = document.getElementById('res-acc-details');
        if (accDetailsEl) {
            let detailHtml = '';
            const recommended = Object.entries(result.accessory_requirements || {}).map(([type, item]) => {
                if (!item || !item.pieces) return '';
                const labels = {
                    planka_karniznaya: 'Планка карнизная',
                    doska_vetrovaya: 'Планка торцевая',
                    konek_dvuskatny: 'Конёк и накосные рёбра',
                    endova_vnutrennyaya: 'Ендова нижняя',
                    endova_verhnyaya: 'Ендова верхняя',
                    planka_figurnaya_endova_verhnyaya: 'Ендова фигурная верхняя',
                    modul_obhoda_truby: 'Модуль обхода трубы'
                };
                const measurement = item.length_m !== undefined ? ` — ${item.length_m} м` : '';
                const purchase = item.purchase_length_m !== undefined ? ` (${item.purchase_length_m} м закупки)` : '';
                return `<div class="result-item"><span class="result-label">${labels[type] || type}${measurement}</span><span class="result-value">${item.pieces} ${item.unit || 'шт.'}${purchase}</span></div>`;
            }).join('');
            if (recommended) detailHtml += `<h4 style="margin:20px 0 8px;">Необходимые доборы по геометрии крыши</h4>${recommended}`;
            const calculationNotes = result.accessory_requirements?.notes || [];
            if (calculationNotes.length) detailHtml += `<p class="accessory-calc-note">${calculationNotes.join(' ')}</p>`;
            if (accItemsHtml) {
                detailHtml += `<h4 style="margin:20px 0 8px;">Выбранные доборные элементы</h4>${accItemsHtml}`;
            }
            accDetailsEl.innerHTML = detailHtml;
        }

        // Сбросить прошлое состояние блока добавления в корзину при новом расчёте
        const msgEl = document.getElementById('cart-feedback-msg');
        if (msgEl) {
            msgEl.style.display = 'none';
            msgEl.textContent = '';
            msgEl.className = 'contact-feedback-msg';
        }
        const goToCartLink = document.getElementById('go-to-cart-link');
        if (goToCartLink) goToCartLink.style.display = 'none';
        const addCartBtn = document.getElementById('add-to-cart-btn');
        if (addCartBtn) {
            addCartBtn.classList.remove('is-added');
            const labelSpan = addCartBtn.querySelector('span');
            if (labelSpan) labelSpan.textContent = 'Добавить в корзину';
        }

    } catch (error) {
        console.error('Error calculating:', error);
        alert('Сетевая ошибка при обращении к серверу расчетов.');
    }
}

const CART_STORAGE_KEY = 'mc37_cart_items';

const ROOF_TYPE_LABELS = {
    odnoskat: 'Односкатная',
    dvuskat: 'Двускатная',
    valm: 'Вальмовая',
    shatr: 'Шатровая',
    mansard: 'Мансардная',
};

function getCartItems() {
    try {
        const stored = localStorage.getItem(CART_STORAGE_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (e) {
        console.warn('Could not read cart from localStorage', e);
    }
    return [];
}

function saveCartItems(items) {
    try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
        console.warn('Could not save cart to localStorage', e);
    }
    updateHeaderCartCount(items);
}

function updateHeaderCartCount(items) {
    const cart = Array.isArray(items) ? items : getCartItems();
    const totalQty = cart.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
    document.querySelectorAll('.cart-count').forEach(badge => {
        badge.textContent = String(totalQty);
        badge.classList.remove('badge-pop');
        void badge.offsetWidth;
        badge.classList.add('badge-pop');
    });
}

function addCalculationToCart() {
    const msgEl = document.getElementById('cart-feedback-msg');
    const addBtn = document.getElementById('add-to-cart-btn');
    const goToCartLink = document.getElementById('go-to-cart-link');

    const showMsg = (text, isError) => {
        if (!msgEl) return;
        msgEl.textContent = text;
        msgEl.className = `contact-feedback-msg ${isError ? 'error' : 'success'}`;
        msgEl.style.display = 'block';
    };

    if (!lastCalculationData) {
        showMsg('Сначала выполните расчёт объёмов материалов.', true);
        return;
    }

    const calc = lastCalculationData;
    const roofLabel = ROOF_TYPE_LABELS[calc.roof_type] || 'Кровля';
    const thicknessStr = String(calc.thickness || state.thickness || 0.45).replace('.', ',');
    const fullArea = calc.full_sheets_area > 0 ? calc.full_sheets_area : calc.area;
    const colorText = calc.color_name || 'Стандарт';
    const colorKey = colorText.toLowerCase().replace(/[^a-zа-я0-9]+/gi, '-').replace(/^-|-$/g, '');

    const newItems = [];

    // 1. Основной кровельный материал
    const mainImage = calc.material === 'proffnastil'
        ? 'assets/profile-sheet-hero.png'
        : 'assets/metal-tile-transparent-v2.png';

    const mainSpecs = [
        'Расчёт калькулятора',
        roofLabel,
        `${thicknessStr} мм`,
        colorText,
        `Кровля ${Number(calc.area || 0).toFixed(2)} м²`,
        `Листы ${Number(fullArea || 0).toFixed(2)} м²`,
    ].filter(Boolean);

    newItems.push({
        id: `calc-roof-${calc.profile || 'profile'}-${thicknessStr}-${colorKey}`,
        slug: `calc-${calc.profile || 'roof'}`,
        name: `${calc.profile_name || 'Кровельный материал'} ${thicknessStr} мм`,
        category: `Расчёт кровли · ${roofLabel}`,
        specs: mainSpecs,
        image: mainImage,
        price: 0,
        priceOnRequest: true,
        unit: 'лист.',
        qty: Math.max(1, parseInt(calc.sheets_count, 10) || 1),
        selected: true,
        url: 'calculator.html',
    });

    // 2. Выбранные доборные элементы
    (calc.selected_accessories || []).forEach(acc => {
        const isLinear = acc.unit === 'пог. м';
        const accObj = accessoriesData.find(a => a.id === acc.id);
        const accImage = accObj?.photo || 'static/images/no-photo.svg';
        const title = acc.name && acc.product_type_display && !acc.name.toLowerCase().startsWith(acc.product_type_display.toLowerCase())
            ? `${acc.product_type_display} — ${acc.name}`
            : (acc.name || acc.product_type_display || 'Доборный элемент');

        const accSpecs = [
            'Расчёт калькулятора',
            acc.product_type_display,
            isLinear ? `Длина ${acc.quantity} ${acc.unit}` : `${acc.quantity} ${acc.unit}`,
        ].filter(Boolean);

        newItems.push({
            id: `calc-acc-${acc.id}`,
            slug: `calc-acc-${acc.id}`,
            name: title,
            category: 'Доборные элементы',
            specs: accSpecs,
            image: accImage,
            price: 0,
            priceOnRequest: true,
            unit: isLinear ? 'компл.' : (acc.unit || 'шт.'),
            qty: isLinear ? 1 : Math.max(1, Math.round(Number(acc.quantity) || 1)),
            selected: true,
            url: 'calculator.html',
        });
    });

    // 3. Утеплитель
    if (calc.insulation_packs > 0) {
        const insThick = state.options?.uteplitel_thickness || 150;
        newItems.push({
            id: `calc-insulation-${insThick}`,
            slug: `calc-insulation-${insThick}`,
            name: `Утеплитель ${insThick} мм`,
            category: 'Расчёт кровли · Утеплитель',
            specs: [
                'Расчёт калькулятора',
                `Толщина ${insThick} мм`,
                `Объём ${calc.insulation_volume_m3} м³`,
                `${calc.insulation_packs} уп.`,
            ],
            image: 'assets/layers/05-insulation.png',
            price: 0,
            priceOnRequest: true,
            unit: 'уп.',
            qty: Math.max(1, parseInt(calc.insulation_packs, 10) || 1),
            selected: true,
            url: 'calculator.html',
        });
    }

    // 4. Софиты
    if (calc.sofit_area > 0) {
        const overhang = state.options?.sofit_overhang || 0.5;
        newItems.push({
            id: 'calc-sofit',
            slug: 'calc-sofit',
            name: 'Софиты (подшивка свесов)',
            category: 'Расчёт кровли · Софиты',
            specs: [
                'Расчёт калькулятора',
                `Площадь ${Number(calc.sofit_area).toFixed(2)} м²`,
                `Свес ${overhang} м`,
            ],
            image: 'static/images/no-photo.svg',
            price: 0,
            priceOnRequest: true,
            unit: 'м²',
            qty: Math.max(1, Math.ceil(Number(calc.sofit_area) || 1)),
            selected: true,
            url: 'calculator.html',
        });
    }

    // 5. Стропильная система
    if (calc.stropila_enabled) {
        newItems.push({
            id: 'calc-stropila',
            slug: 'calc-stropila',
            name: 'Стропильная система',
            category: 'Расчёт кровли · Стропила',
            specs: [
                'Расчёт калькулятора',
                `На площадь ${Number(calc.stropila_area || calc.area || 0).toFixed(2)} м²`,
            ],
            image: 'assets/layers/06-rafters.png',
            price: 0,
            priceOnRequest: true,
            unit: 'компл.',
            qty: 1,
            selected: true,
            url: 'calculator.html',
        });
    }

    const cart = getCartItems();
    newItems.forEach(item => {
        const existingIdx = cart.findIndex(existing => existing.id === item.id);
        if (existingIdx >= 0) {
            cart[existingIdx] = { ...cart[existingIdx], ...item };
        } else {
            cart.push(item);
        }
    });

    saveCartItems(cart);

    if (addBtn) {
        addBtn.classList.add('is-added');
        const labelSpan = addBtn.querySelector('span');
        if (labelSpan) labelSpan.textContent = 'Добавлено в корзину ✓';
    }
    if (goToCartLink) {
        goToCartLink.style.display = 'inline-flex';
    }

    const posCount = newItems.length;
    const posWord = posCount === 1 ? 'позиция' : (posCount >= 2 && posCount <= 4 ? 'позиции' : 'позиций');
    showMsg(`Готово! В корзину добавлено ${posCount} ${posWord} из вашего расчёта.`, false);
}
