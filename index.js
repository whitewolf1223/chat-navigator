(function() {
    'use strict';

    const MODULE_NAME = 'chat-navigator';
    const MESSAGES_PER_PAGE = 50;
    
    let currentPage = 0;
    let totalMessages = 0;
    let rendering = false;
    let generationRunning = false;
    let isNavigatorActive = false;
    let isCollapsed = false;
    
    // Для перетаскивания
    let isDragging = false;
    let currentX;
    let currentY;
    let initialX;
    let initialY;
    let xOffset = 0;
    let yOffset = 0;

    // ========== ОСНОВНЫЕ ФУНКЦИИ ==========

    function getAllMessages() {
        const context = SillyTavern.getContext();
        return context.chat || [];
    }

    function hasOpenEditor() {
        return $('#chat .edit_textarea, #chat .reasoning_edit_textarea, #chat .mes_edit_buttons:visible').length > 0;
    }

    function canNavigate() {
        if (rendering || generationRunning || $('#mes_stop').is(':visible')) return false;
        if (hasOpenEditor()) {
            toastr.warning('Сначала сохраните или отмените редактирование сообщения');
            return false;
        }
        return true;
    }

    function displayMessageRange(startIndex, endIndex, scrollToEnd = false) {
        if (!isNavigatorActive || !canNavigate()) return false;
        const context = SillyTavern.getContext();
        const messages = context.chat;
        if (typeof context.addOneMessage !== 'function') {
            toastr.error('Эта версия SillyTavern не поддерживает штатную отрисовку сообщений');
            return false;
        }
        totalMessages = messages.length;
        startIndex = Math.max(0, Math.min(startIndex, Math.max(0, totalMessages - 1)));
        endIndex = Math.min(totalMessages, endIndex);
        rendering = true;
        try {
            // Only replace the visible DOM. Never replace, truncate or copy the actual chat array.
            $('#chat').empty().addClass('chat-navigator-active');
            for (let index = startIndex; index < endIndex; index++) {
                context.addOneMessage(messages[index], { forceId: index, scroll: false, showSwipes: false });
            }
            // The core marks the last rendered element as last_mes, even on historical pages.
            if (endIndex < totalMessages) $('#chat .mes').removeClass('last_mes');
            $('#chat').toggleClass('chat-navigator-historical', endIndex < totalMessages);
            context.swipe?.refresh?.(true, false);
            updateNavigatorInfo(startIndex, endIndex);
            $('#chat').scrollTop(scrollToEnd ? $('#chat')[0].scrollHeight : 0);
            return true;
        } catch (error) {
            console.error('[Chat Navigator] Render failed', error);
            toastr.error('Не удалось отобразить страницу');
            resetNavigatorState();
            $('#chat').empty();
            Promise.resolve(context.printMessages?.()).catch(console.error);
            return false;
        } finally {
            rendering = false;
        }
    }

    function updateNavigatorInfo(start, end) {
        const totalPages = Math.ceil(totalMessages / MESSAGES_PER_PAGE);
        currentPage = Math.floor(start / MESSAGES_PER_PAGE);
        
        $('#nav-info-value').text(`${totalMessages ? start + 1 : 0}-${end} / ${totalMessages}`);
        $('#nav-page-value').text(`${currentPage + 1} / ${totalPages}`);
        
        $('#nav-prev').prop('disabled', start === 0);
        $('#nav-next').prop('disabled', end >= totalMessages);
        $('#nav-to-start').prop('disabled', start === 0);
        $('#nav-to-end').prop('disabled', end >= totalMessages);
    }

    // ========== НАВИГАЦИЯ ==========

    function goToNextPage() {
        const startIndex = (currentPage + 1) * MESSAGES_PER_PAGE;
        if (startIndex >= getAllMessages().length) return;
        const endIndex = startIndex + MESSAGES_PER_PAGE;
        displayMessageRange(startIndex, endIndex);
    }

    function goToPrevPage() {
        const startIndex = Math.max(0, (currentPage - 1) * MESSAGES_PER_PAGE);
        const endIndex = startIndex + MESSAGES_PER_PAGE;
        displayMessageRange(startIndex, endIndex);
    }

    function goToStart() {
        displayMessageRange(0, MESSAGES_PER_PAGE);
    }

    function goToEnd() {
        totalMessages = getAllMessages().length;
        const startIndex = Math.max(0, Math.floor((totalMessages - 1) / MESSAGES_PER_PAGE) * MESSAGES_PER_PAGE);
        displayMessageRange(startIndex, totalMessages, true);
    }

    function goToMessage(messageNumber) {
        totalMessages = getAllMessages().length;
        const messageIndex = messageNumber - 1;
        
        if (!Number.isInteger(messageIndex) || messageIndex < 0 || messageIndex >= totalMessages) {
            toastr.error(`Сообщение #${messageNumber} не существует`);
            return;
        }
        
        const page = Math.floor(messageIndex / MESSAGES_PER_PAGE);
        const startIndex = page * MESSAGES_PER_PAGE;
        const endIndex = startIndex + MESSAGES_PER_PAGE;
        
        if (!displayMessageRange(startIndex, endIndex)) return;
        
        setTimeout(() => {
            const messageElement = $(`#chat .mes[mesid="${messageIndex}"]`);
            if (messageElement.length) {
                messageElement[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
                messageElement.addClass('highlight-message');
                setTimeout(() => {
                    messageElement.removeClass('highlight-message');
                }, 2000);
            }
        }, 100);
    }

    // ========== АКТИВАЦИЯ/ДЕАКТИВАЦИЯ ==========

    function activateNavigator() {
        if (isNavigatorActive) {
            void deactivateNavigator();
            return;
        }
        if (!canNavigate()) return;
        const context = SillyTavern.getContext();
        if (!context.chat?.length) {
            toastr.warning('Нет сообщений для навигации');
            return;
        }
        if (typeof context.addOneMessage !== 'function' || typeof context.printMessages !== 'function') {
            toastr.error('Обновите SillyTavern: отсутствуют необходимые функции чата');
            return;
        }
        totalMessages = context.chat.length;
        isNavigatorActive = true;
        $('#navigator-controls').slideDown(200);
        $('#nav-power-btn').addClass('active');
        $('#nav-status').text('ВКЛ');
        goToEnd();
    }

    function resetNavigatorState() {
        isNavigatorActive = false;
        $('#chat').removeClass('chat-navigator-active chat-navigator-historical');
        $('#navigator-controls').slideUp(200);
        $('#nav-power-btn').removeClass('active');
        $('#nav-status').text('ВЫКЛ');
    }

    async function deactivateNavigator({ force = false } = {}) {
        if (!isNavigatorActive || rendering || (!force && !canNavigate())) return;
        const context = SillyTavern.getContext();
        resetNavigatorState();
        rendering = true;
        try {
            // Restore the standard view from live in-memory messages without reloading from disk.
            $('#chat').empty();
            await context.printMessages();
        } catch (error) {
            console.error('[Chat Navigator] Restore failed', error);
            toastr.error('Не удалось восстановить обычный вид чата');
        } finally {
            rendering = false;
        }
    }

    function setupChatEvents() {
        const { eventSource, eventTypes } = SillyTavern.getContext();
        if (!eventSource || !eventTypes) return;
        const on = (name, callback) => {
            if (eventTypes[name]) eventSource.on(eventTypes[name], callback);
        };
        on('CHAT_CHANGED', () => {
            resetNavigatorState();
            generationRunning = false;
        });
        on('GENERATION_STARTED', async (_type, _options, dryRun) => {
            if (dryRun) return;
            generationRunning = true;
            if (isNavigatorActive) await deactivateNavigator({ force: true });
        });
        on('GENERATION_ENDED', () => { generationRunning = false; });
        on('GENERATION_STOPPED', () => { generationRunning = false; });
        // If a message is sent or removed by another extension, restore the normal view.
        on('MESSAGE_SENT', async () => {
            if (isNavigatorActive) await deactivateNavigator({ force: true });
        });
        on('MESSAGE_DELETED', async () => {
            if (isNavigatorActive) await deactivateNavigator({ force: true });
        });
    }

    // ========== СВОРАЧИВАНИЕ/РАЗВОРАЧИВАНИЕ ==========

    function toggleCollapse() {
        const panel = $('#chat-navigator-panel');
        const arrow = $('.toggle-arrow');
        
        if (isCollapsed) {
            panel.removeClass('collapsed');
            arrow.text('▼');
            isCollapsed = false;
        } else {
            panel.addClass('collapsed');
            arrow.text('▶');
            isCollapsed = true;
        }
    }

    // ========== ПЕРЕТАСКИВАНИЕ ==========

    function dragStart(e) {
        if (e.target.closest('.nav-toggle-collapse') || 
            e.target.closest('.nav-btn') || 
            e.target.closest('.nav-goto-input') || 
            e.target.closest('.nav-goto-btn') ||
            e.target.closest('.nav-power-btn')) {
            return;
        }
        
        const panel = document.getElementById('chat-navigator-panel');
        
        if (e.type === 'touchstart') {
            initialX = e.touches[0].clientX - xOffset;
            initialY = e.touches[0].clientY - yOffset;
        } else {
            initialX = e.clientX - xOffset;
            initialY = e.clientY - yOffset;
        }

        isDragging = true;
        panel.classList.add('dragging');
    }

    function drag(e) {
        if (!isDragging) return;

        e.preventDefault();

        const panel = document.getElementById('chat-navigator-panel');

        if (e.type === 'touchmove') {
            currentX = e.touches[0].clientX - initialX;
            currentY = e.touches[0].clientY - initialY;
        } else {
            currentX = e.clientX - initialX;
            currentY = e.clientY - initialY;
        }

        xOffset = currentX;
        yOffset = currentY;

        panel.style.transform = `translate(${currentX}px, ${currentY}px)`;
    }

    function dragEnd(e) {
        if (!isDragging) return;
        
        const panel = document.getElementById('chat-navigator-panel');
        
        initialX = currentX;
        initialY = currentY;

        isDragging = false;
        panel.classList.remove('dragging');
    }

    // ========== СОЗДАНИЕ UI ==========

    function createNavigatorUI() {
        if ($('#chat-navigator-panel').length) {
            console.log('Chat Navigator UI already exists');
            return;
        }
        
        const navHTML = `
            <div id="chat-navigator-panel" class="chat-navigator-panel">
                <div class="nav-header">
                    <div class="nav-icon">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
                        </svg>
                    </div>
                    <button class="nav-toggle-collapse" title="Свернуть">
                        <span class="toggle-arrow">▼</span>
                    </button>
                </div>
                
                <div class="nav-content">
                    <button id="nav-power-btn" class="nav-power-btn">
                        <span class="nav-power-label">Навигатор</span>
                        <span id="nav-status" class="nav-power-status">ВЫКЛ</span>
                    </button>
                    
                    <div id="navigator-controls" style="display: none;">
                        <div class="nav-stat">
                            <span class="nav-stat-label">Сообщения</span>
                            <span id="nav-info-value" class="nav-stat-value">-</span>
                        </div>
                        
                        <div class="nav-stat">
                            <span class="nav-stat-label">Страница</span>
                            <span id="nav-page-value" class="nav-stat-value">-</span>
                        </div>
                        
                        <div class="nav-buttons-group">
                            <span class="nav-buttons-label">Навигация</span>
                            <div class="nav-buttons-grid">
                                <button id="nav-to-start" class="nav-btn" title="В начало">
                                    <i class="fa-solid fa-backward-fast"></i>
                                </button>
                                <button id="nav-prev" class="nav-btn" title="Назад">
                                    <i class="fa-solid fa-chevron-left"></i>
                                </button>
                                <button id="nav-next" class="nav-btn" title="Вперёд">
                                    <i class="fa-solid fa-chevron-right"></i>
                                </button>
                                <button id="nav-to-end" class="nav-btn" title="В конец">
                                    <i class="fa-solid fa-forward-fast"></i>
                                </button>
                            </div>
                        </div>
                        
                        <div class="nav-goto-group">
                            <span class="nav-goto-label">Перейти к №</span>
                            <div class="nav-goto-box">
                                <input type="number" id="nav-goto-input" class="nav-goto-input" placeholder="123" min="1">
                                <button id="nav-goto-btn" class="nav-goto-btn">
                                    <i class="fa-solid fa-arrow-right"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        $('body').append(navHTML);
        console.log('Chat Navigator UI created');
        
        attachEventHandlers();
        setupDragging();
    }

    function attachEventHandlers() {
        // Structural operations can assume the full DOM. Keep text editing native.
        document.addEventListener('click', event => {
            if (!isNavigatorActive) return;
            const target = event.target.closest?.('#chat .mes_edit_up, #chat .mes_edit_down, #chat .mes_edit_copy, #chat .mes_edit_delete');
            if (!target) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            toastr.info('Для перемещения, копирования или удаления сообщения выключите навигатор');
        }, true);

        // Сворачивание
        $('.nav-toggle-collapse').on('click', toggleCollapse);
        
        // Клик на свёрнутую панель
        $(document).on('click', '.chat-navigator-panel.collapsed', function(e) {
            if (!$(e.target).closest('.nav-toggle-collapse').length) {
                toggleCollapse();
            }
        });
        
        // Вкл/выкл навигатора
        $('#nav-power-btn').on('click', activateNavigator);
        
        // Навигация
        $('#nav-prev').on('click', goToPrevPage);
        $('#nav-next').on('click', goToNextPage);
        $('#nav-to-start').on('click', goToStart);
        $('#nav-to-end').on('click', goToEnd);
        
        // Переход к сообщению
        $('#nav-goto-btn').on('click', () => {
            const messageNumber = parseInt($('#nav-goto-input').val());
            if (messageNumber) {
                goToMessage(messageNumber);
                $('#nav-goto-input').val('');
            }
        });
        
        $('#nav-goto-input').on('keypress', (e) => {
            if (e.which === 13) {
                $('#nav-goto-btn').click();
            }
        });
        
        // Горячие клавиши
        $(document).on('keydown', (e) => {
            if (!isNavigatorActive || $(e.target).is('input, textarea, [contenteditable=true]')) return;
            
            if (e.ctrlKey && e.key === 'ArrowLeft') {
                e.preventDefault();
                goToPrevPage();
            }
            if (e.ctrlKey && e.key === 'ArrowRight') {
                e.preventDefault();
                goToNextPage();
            }
            if (e.ctrlKey && e.key === 'Home') {
                e.preventDefault();
                goToStart();
            }
            if (e.ctrlKey && e.key === 'End') {
                e.preventDefault();
                goToEnd();
            }
        });
        
        console.log('Chat Navigator event handlers attached');
    }

    function setupDragging() {
        const panel = document.getElementById('chat-navigator-panel');
        
        panel.addEventListener('mousedown', dragStart);
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', dragEnd);
        
        panel.addEventListener('touchstart', dragStart, { passive: false });
        document.addEventListener('touchmove', drag, { passive: false });
        document.addEventListener('touchend', dragEnd);
        
        console.log('Chat Navigator dragging enabled');
    }

    // ========== ИНИЦИАЛИЗАЦИЯ ==========

    jQuery(async () => {
        console.log('Chat Navigator extension loading...');
        
        while (!window.SillyTavern || !SillyTavern.getContext) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        let attempts = 0;
        while (!$('#chat').length && attempts < 50) {
            await new Promise(resolve => setTimeout(resolve, 200));
            attempts++;
        }
        
        if ($('#chat').length) {
            createNavigatorUI();
            setupChatEvents();
            console.log('✅ Chat Navigator loaded successfully');
        } else {
            console.error('❌ Chat Navigator: #chat element not found');
        }
    });
})();
