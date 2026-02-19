(function() {
    'use strict';

    const MODULE_NAME = 'chat-navigator';
    const MESSAGES_PER_PAGE = 50;
    
    let currentPage = 0;
    let totalMessages = 0;
    let originalMessages = [];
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

    function displayMessageRange(startIndex, endIndex) {
        const context = SillyTavern.getContext();
        
        if (originalMessages.length === 0) {
            originalMessages = [...getAllMessages()];
        }

        totalMessages = originalMessages.length;
        
        startIndex = Math.max(0, startIndex);
        endIndex = Math.min(totalMessages, endIndex);
        
        const messagesToShow = originalMessages.slice(startIndex, endIndex);
        
        context.chat = messagesToShow;
        $('#chat').empty();
        
        messagesToShow.forEach((message, index) => {
            const actualIndex = startIndex + index;
            addMessageToChat(message, actualIndex);
        });

        updateNavigatorInfo(startIndex, endIndex);
    }

    function addMessageToChat(message, index) {
        const messageDiv = document.createElement('div');
        messageDiv.classList.add('mes');
        
        if (message.is_user) {
            messageDiv.classList.add('user');
        } else {
            messageDiv.classList.add('character');
        }
        
        messageDiv.setAttribute('data-message-index', index);
        
        const messageNumber = document.createElement('div');
        messageNumber.classList.add('message-number');
        messageNumber.textContent = `#${index + 1}`;
        messageDiv.appendChild(messageNumber);
        
        const nameBlock = document.createElement('div');
        nameBlock.classList.add('mes_block');
        const nameDiv = document.createElement('div');
        nameDiv.classList.add('ch_name');
        nameDiv.textContent = message.name || (message.is_user ? 'You' : 'Character');
        nameBlock.appendChild(nameDiv);
        messageDiv.appendChild(nameBlock);
        
        const textBlock = document.createElement('div');
        textBlock.classList.add('mes_block');
        const textDiv = document.createElement('div');
        textDiv.classList.add('mes_text');
        textDiv.innerHTML = message.mes || '';
        textBlock.appendChild(textDiv);
        messageDiv.appendChild(textBlock);
        
        $('#chat').append(messageDiv);
    }

    function updateNavigatorInfo(start, end) {
        const totalPages = Math.ceil(totalMessages / MESSAGES_PER_PAGE);
        currentPage = Math.floor(start / MESSAGES_PER_PAGE);
        
        $('#nav-info-value').text(`${start + 1}-${end} / ${totalMessages}`);
        $('#nav-page-value').text(`${currentPage + 1} / ${totalPages}`);
        
        $('#nav-prev').prop('disabled', start === 0);
        $('#nav-next').prop('disabled', end >= totalMessages);
        $('#nav-to-start').prop('disabled', start === 0);
        $('#nav-to-end').prop('disabled', end >= totalMessages);
    }

    // ========== НАВИГАЦИЯ ==========

    function goToNextPage() {
        const startIndex = (currentPage + 1) * MESSAGES_PER_PAGE;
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
        const startIndex = Math.max(0, totalMessages - MESSAGES_PER_PAGE);
        displayMessageRange(startIndex, totalMessages);
    }

    function goToMessage(messageNumber) {
        const messageIndex = messageNumber - 1;
        
        if (messageIndex < 0 || messageIndex >= totalMessages) {
            toastr.error(`Сообщение #${messageNumber} не существует`);
            return;
        }
        
        const page = Math.floor(messageIndex / MESSAGES_PER_PAGE);
        const startIndex = page * MESSAGES_PER_PAGE;
        const endIndex = startIndex + MESSAGES_PER_PAGE;
        
        displayMessageRange(startIndex, endIndex);
        
        setTimeout(() => {
            const messageElement = $(`.mes[data-message-index="${messageIndex}"]`);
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
            deactivateNavigator();
            return;
        }
        
        const allMessages = getAllMessages();
        if (!allMessages || allMessages.length === 0) {
            toastr.warning('Нет сообщений для навигации');
            return;
        }
        
        originalMessages = [...allMessages];
        totalMessages = originalMessages.length;
        isNavigatorActive = true;
        
        $('#navigator-controls').slideDown(200);
        $('#nav-power-btn').addClass('active');
        $('#nav-status').text('ВКЛ');
        
        goToEnd();
        
        toastr.success('Навигатор активирован');
    }

    function deactivateNavigator() {
        if (!isNavigatorActive) return;
        
        isNavigatorActive = false;
        originalMessages = [];
        
        $('#navigator-controls').slideUp(200);
        $('#nav-power-btn').removeClass('active');
        $('#nav-status').text('ВЫКЛ');
        
        toastr.info('Навигатор деактивирован - перезагружаю чат...');
        
        // Используем встроенную функцию SillyTavern для перезагрузки чата
        const context = SillyTavern.getContext();
        if (context && typeof context.reloadCurrentChat === 'function') {
            context.reloadCurrentChat();
        } else {
            // Запасной вариант
            location.reload();
        }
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
            if (!isNavigatorActive) return;
            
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
            console.log('✅ Chat Navigator loaded successfully');
        } else {
            console.error('❌ Chat Navigator: #chat element not found');
        }
    });
})();
