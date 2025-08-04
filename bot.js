require('dotenv').config()
const { Telegraf, Markup } = require('telegraf')
const crypto = require('crypto')

const bot = new Telegraf(process.env.BOT_TOKEN)

const ADMIN_IDS = process.env.ADMIN_CHAT_IDS
    ? process.env.ADMIN_CHAT_IDS.split(',').map(id => parseInt(id.trim()))
    : []
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default_encryption_key'

if (!process.env.BOT_TOKEN) {
    console.error('❌ ERROR: BOT_TOKEN not found in environment variables')
    process.exit(1)
}

if (!process.env.ADMIN_CHAT_IDS) {
    console.error('❌ ERROR: ADMIN_CHAT_IDS not found in environment variables')
    process.exit(1)
}

if (ADMIN_IDS.length === 0) {
    console.error('❌ ERROR: Failed to parse ADMIN_CHAT_IDS')
    process.exit(1)
}

const tempData = {
    pendingMessages: new Map(),
    messageCounter: 0,
    awaitingResponse: new Map(),
    questionHistory: new Map(),
    userLanguages: new Map(),
}

const languages = {
    ru: {
        welcome_admin: '🛡️ Добро пожаловать, Администратор!',
        welcome_user: '👋 Добро пожаловать!',
        admin_panel_active: '📊 Панель администратора активна',
        your_chat_id: '🆔 Ваш Chat ID',
        
        ask_question: '❓ Задать вопрос',
        reply_button: '💬 Ответить',
        cancel: '❌ Отмена',
        ask_again: '❓ Задать еще вопрос',
        change_language: '🌐 Сменить язык',
        
        question_sent: '✅ Вопрос отправлен!',
        answer_received: '📨 Получен ответ!',
        write_question: '✍️ Напишите ваш вопрос',
        write_answer: '✍️ Напишите ваш ответ',
        question_cancelled: '❌ Вопрос отменен',
        answer_sent: '✅ Ответ отправлен!',
        
        write_question_desc: '📝 Напишите ваш вопрос администратору или отправьте файл (фото/видео с подписью).',
        admin_waiting: '🔄 Ожидаю сообщения от пользователей...',
        admin_instruction: 'Чтобы ответить на вопрос, нажмите кнопку "Ответить" под сообщением пользователя.',
        
        from: '👤 От',
        your_question: '❓ Ваш вопрос',
        admin_answer: '🛡️ Ответ администратора',
        new_message: '💬 Новое сообщение',
        
        photo: '🖼️ Фото',
        video: '📹 Видео',
        with_caption: 'с подписью',
        caption: 'Подпись',
        
        admin_error: '❌ Вы администратор!',
        no_access: '❌ Нет доступа!',
        question_not_found: '❌ Вопрос не найден или устарел!',
        error_occurred: '❌ Произошла ошибка. Попробуйте позже.',
        answer_cancelled: '❌ Ответ отменен',
        
        admins_notified: '📊 Уведомлено администраторов',
        next_question: '⏰ Следующий вопрос: можете отправить сразу',
        
        status_info: '📊 Информация о статусе',
        user_data: '🆔 Ваши данные',
        username: 'Имя пользователя',
        name: 'Имя',
        admin_by_user_id: 'Админ (по User ID)',
        admin_by_chat_id: 'Админ (по Chat ID)',
        configured_admins: 'Настроенные админы',
        
        answer_mode: '✍️ Режим ответа',
        write_next_message: 'Напишите ваш ответ следующим сообщением (можно с фото/видео с подписью)',
        
        send_error: '❌ Ошибка отправки!',
        user_blocked: 'Пользователь заблокировал бота или остановил чат.',
        invalid_request: 'Некорректный запрос. Возможно, неверный ID чата или файл.',
        technical_error: 'Техническая ошибка при отправке сообщения.',
        contact_other_way: 'Попробуйте связаться с пользователем другим способом.',
        
        select_language: '🌐 Выберите язык / Select Language',
        language_changed: '✅ Язык изменен на русский',
    },
    
    en: {
        welcome_admin: '🛡️ Welcome, Administrator!',
        welcome_user: '👋 Welcome!',
        admin_panel_active: '📊 Admin panel is active',
        your_chat_id: '🆔 Your Chat ID',
        
        ask_question: '❓ Ask Question',
        reply_button: '💬 Reply',
        cancel: '❌ Cancel',
        ask_again: '❓ Ask Another Question',
        change_language: '🌐 Change Language',
        
        question_sent: '✅ Question sent!',
        answer_received: '📨 Answer received!',
        write_question: '✍️ Write your question',
        write_answer: '✍️ Write your answer',
        question_cancelled: '❌ Question cancelled',
        answer_sent: '✅ Answer sent!',
        
        write_question_desc: '📝 Write your question to the administrator or send a file (photo/video with caption).',
        admin_waiting: '🔄 Waiting for messages from users...',
        admin_instruction: 'To reply to a question, press the "Reply" button under the user\'s message.',
        
        from: '👤 From',
        your_question: '❓ Your question',
        admin_answer: '🛡️ Administrator\'s answer',
        new_message: '💬 New message',
        
        photo: '🖼️ Photo',
        video: '📹 Video',
        with_caption: 'with caption',
        caption: 'Caption',
        
        admin_error: '❌ You are an administrator!',
        no_access: '❌ No access!',
        question_not_found: '❌ Question not found or expired!',
        error_occurred: '❌ An error occurred. Please try again later.',
        answer_cancelled: '❌ Answer cancelled',
        
        admins_notified: '📊 Administrators notified',
        next_question: '⏰ Next question: you can send immediately',
        
        status_info: '📊 Status information',
        user_data: '🆔 Your data',
        username: 'Username',
        name: 'Name',
        admin_by_user_id: 'Admin (by User ID)',
        admin_by_chat_id: 'Admin (by Chat ID)',
        configured_admins: 'Configured admins',
        
        answer_mode: '✍️ Answer mode',
        write_next_message: 'Write your answer in the next message (can include photo/video with caption)',
        
        send_error: '❌ Send error!',
        user_blocked: 'User blocked the bot or stopped the chat.',
        invalid_request: 'Invalid request. Possibly wrong chat ID or file.',
        technical_error: 'Technical error while sending message.',
        contact_other_way: 'Try contacting the user another way.',
        
        select_language: '🌐 Select Language / Выберите язык',
        language_changed: '✅ Language changed to English',
    }
}

function getUserLanguage(userId) {
    return tempData.userLanguages.get(userId) || 'ru'
}

function setUserLanguage(userId, language) {
    tempData.userLanguages.set(userId, language)
}

function getText(userId, key) {
    const userLang = getUserLanguage(userId)
    return languages[userLang][key] || languages['en'][key] || key
}

function encryptData(text) {
    const cipher = crypto.createCipher('aes-256-cbc', ENCRYPTION_KEY)
    let encrypted = cipher.update(text, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    return encrypted
}

function decryptData(encryptedText) {
    const decipher = crypto.createDecipher('aes-256-cbc', ENCRYPTION_KEY)
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8')
    decrypted += decipher.final('utf8')
    return decrypted
}

function isAdmin(userId) {
    return ADMIN_IDS.includes(userId)
}

function generateMessageId() {
    return ++tempData.messageCounter
}

function escapeMarkdownV2(text) {
    return text.replace(/[_*[\]()~`>#+=|{}.!-]/g, '\\$&')
}

function createMessageBox(title, content = '', userId = null) {
    const escapedTitle = escapeMarkdownV2(title)
    let message = `*${escapedTitle}*`

    if (content) {
        const escapedContent = escapeMarkdownV2(content)
        message += `\n\n${escapedContent}`
    }

    return message
}

bot.use(async (ctx, next) => {
    const userId = ctx.from?.id
    const userType = isAdmin(userId) ? 'ADMIN' : 'USER'
    const action = ctx.message?.text || ctx.callbackQuery?.data || 'unknown'

    console.log(`[${new Date().toISOString()}] ${userType} ${userId}: ${action}`)
    return next()
})

bot.command('language', async ctx => {
    const userId = ctx.from.id
    
    await ctx.reply(
        createMessageBox('🌐 Language / Язык'),
        {
            parse_mode: 'MarkdownV2',
            reply_markup: {
                inline_keyboard: [
                    [
                        { text: '🇺🇸 English', callback_data: 'lang_en' },
                        { text: '🇷🇺 Русский', callback_data: 'lang_ru' }
                    ],
                ],
            },
        }
    )
})

bot.action('lang_en', async ctx => {
    const userId = ctx.from.id
    setUserLanguage(userId, 'en')
    
    await ctx.reply(
        createMessageBox('✅ Language Changed', getText(userId, 'language_changed'), userId),
        {
            parse_mode: 'MarkdownV2',
            reply_markup: {
                inline_keyboard: [
                    [{ text: getText(userId, 'ask_question'), callback_data: 'ask_question' }],
                    [{ text: getText(userId, 'change_language'), callback_data: 'change_language' }],
                ],
            },
        }
    )
    await ctx.answerCbQuery('Language changed to English')
})

bot.action('lang_ru', async ctx => {
    const userId = ctx.from.id
    setUserLanguage(userId, 'ru')
    
    await ctx.reply(
        createMessageBox('✅ Язык изменен', getText(userId, 'language_changed'), userId),
        {
            parse_mode: 'MarkdownV2',
            reply_markup: {
                inline_keyboard: [
                    [{ text: getText(userId, 'ask_question'), callback_data: 'ask_question' }],
                    [{ text: getText(userId, 'change_language'), callback_data: 'change_language' }],
                ],
            },
        }
    )
    await ctx.answerCbQuery('Язык изменен на русский')
})

bot.command('myid', async ctx => {
    const userId = ctx.from.id
    const chatId = ctx.chat.id
    const username = ctx.from.username || 'N/A'
    const firstName = ctx.from.first_name || 'N/A'

    const content = `👤 User ID: ${userId}\n` +
                   `💬 Chat ID: ${chatId}\n` +
                   `👤 ${getText(userId, 'username')}: @${username}\n` +
                   `📝 ${getText(userId, 'name')}: ${firstName}\n\n` +
                   `📋 For admin setup, use Chat ID`

    await ctx.reply(
        createMessageBox(getText(userId, 'user_data'), content, userId),
        { parse_mode: 'MarkdownV2' }
    )
})

bot.command('status', async ctx => {
    const userId = ctx.from.id
    const chatId = ctx.chat.id
    const isUserAdmin = isAdmin(userId)
    const isChatAdmin = isAdmin(chatId)

    const content = `👤 User ID: ${userId}\n` +
                   `💬 Chat ID: ${chatId}\n` +
                   `🔑 ${getText(userId, 'admin_by_user_id')}: ${isUserAdmin ? '✅' : '❌'}\n` +
                   `🔑 ${getText(userId, 'admin_by_chat_id')}: ${isChatAdmin ? '✅' : '❌'}\n\n` +
                   `📋 ${getText(userId, 'configured_admins')}: ${ADMIN_IDS.join(', ')}`

    await ctx.reply(
        createMessageBox(getText(userId, 'status_info'), content, userId),
        { parse_mode: 'MarkdownV2' }
    )
})

bot.start(async ctx => {
    const userId = ctx.from.id
    const chatId = ctx.chat.id

    if (isAdmin(userId) || isAdmin(chatId)) {
        const content = `${getText(userId, 'admin_panel_active')}\n\n` +
                       `${getText(userId, 'your_chat_id')}: ${chatId}`
        
        await ctx.reply(
            createMessageBox(getText(userId, 'welcome_admin'), content, userId),
            {
                parse_mode: 'MarkdownV2',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: getText(userId, 'change_language'), callback_data: 'change_language' }],
                    ],
                },
            }
        )
    } else {
        const content = `📚 Welcome to the Admin-User Communication Bot!\n\n` +
                       `🔹 Press the button to ask a question:`
        
        await ctx.reply(
            createMessageBox(getText(userId, 'welcome_user'), content, userId),
            {
                parse_mode: 'MarkdownV2',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: getText(userId, 'ask_question'), callback_data: 'ask_question' }],
                        [{ text: getText(userId, 'change_language'), callback_data: 'change_language' }],
                    ],
                },
            }
        )
    }
})

bot.action('change_language', async ctx => {
    await ctx.reply(
        createMessageBox('🌐 Language / Язык'),
        {
            parse_mode: 'MarkdownV2',
            reply_markup: {
                inline_keyboard: [
                    [
                        { text: '🇺🇸 English', callback_data: 'lang_en' },
                        { text: '🇷🇺 Русский', callback_data: 'lang_ru' }
                    ],
                ],
            },
        }
    )
    await ctx.answerCbQuery()
})

bot.action('ask_question', async ctx => {
    const userId = ctx.from.id

    if (isAdmin(userId)) {
        await ctx.answerCbQuery(getText(userId, 'admin_error'), { show_alert: true })
        return
    }

    const content = getText(userId, 'write_question_desc')

    await ctx.reply(
        createMessageBox(getText(userId, 'write_question'), content, userId),
        {
            parse_mode: 'MarkdownV2',
            reply_markup: {
                inline_keyboard: [
                    [{ text: getText(userId, 'cancel'), callback_data: 'cancel_question' }],
                    [{ text: getText(userId, 'change_language'), callback_data: 'change_language' }],
                ],
            },
        }
    )
    tempData.pendingMessages.set(userId, {
        status: 'waiting_question',
        timestamp: Date.now(),
    })
    await ctx.answerCbQuery()
})

bot.action('cancel_question', async ctx => {
    const userId = ctx.from.id
    tempData.pendingMessages.delete(userId)

    const content = `${getText(userId, 'ask_again')}:`

    await ctx.reply(
        createMessageBox(getText(userId, 'question_cancelled'), content, userId),
        {
            parse_mode: 'MarkdownV2',
            reply_markup: {
                inline_keyboard: [
                    [{ text: getText(userId, 'ask_question'), callback_data: 'ask_question' }],
                ],
            },
        }
    )
    await ctx.answerCbQuery(getText(userId, 'question_cancelled'))
})

bot.action(/reply_(\d+)/, async ctx => {
    const questionId = parseInt(ctx.match[1])
    const adminId = ctx.from.id

    if (!isAdmin(adminId)) {
        await ctx.answerCbQuery(getText(adminId, 'no_access'), { show_alert: true })
        return
    }

    const questionData = tempData.questionHistory.get(questionId)
    if (!questionData) {
        await ctx.answerCbQuery(getText(adminId, 'question_not_found'), {
            show_alert: true,
        })
        return
    }

    tempData.awaitingResponse.set(adminId, {
        questionId: questionId,
        studentId: questionData.studentId,
        studentName: questionData.studentName,
        studentUsername: questionData.studentUsername,
        originalQuestion: questionData.originalQuestion,
        photoId: questionData.photoId,
        videoId: questionData.videoId,
        caption: questionData.caption,
    })

    const studentInfo = questionData.studentUsername !== "N/A"
        ? `${questionData.studentName} (@${questionData.studentUsername})`
        : questionData.studentName

    let questionContent = ''
    if (questionData.originalQuestion) {
        questionContent = `💭 Question:\n${questionData.originalQuestion}\n\n`
    } else if (questionData.photoId) {
        questionContent = `🖼️ Question (${getText(adminId, 'photo')}${questionData.caption ? ` ${getText(adminId, 'with_caption')}` : ''}):\n`
    } else if (questionData.videoId) {
        questionContent = `📹 Question (${getText(adminId, 'video')}${questionData.caption ? ` ${getText(adminId, 'with_caption')}` : ''}):\n`
    }

    const content = `${getText(adminId, 'from')}: ${studentInfo}\n` +
                   questionContent +
                   `📝 ${getText(adminId, 'write_next_message')}`

    await ctx.reply(
        createMessageBox(getText(adminId, 'answer_mode'), content, adminId),
        {
            parse_mode: 'MarkdownV2',
            reply_markup: {
                inline_keyboard: [
                    [{ text: getText(adminId, 'cancel'), callback_data: `cancel_reply_${questionId}` }],
                ],
            },
        }
    )
    await ctx.answerCbQuery(getText(adminId, 'write_next_message'))
})

bot.action(/cancel_reply_(\d+)/, async ctx => {
    const questionId = parseInt(ctx.match[1])
    const adminId = ctx.from.id

    const awaitingResponse = tempData.awaitingResponse.get(adminId)
    if (awaitingResponse && awaitingResponse.questionId === questionId) {
        const studentInfo = awaitingResponse.studentUsername !== "N/A"
            ? `${awaitingResponse.studentName} (@${awaitingResponse.studentUsername})`
            : awaitingResponse.studentName

        const baseContent = `${getText(adminId, 'from')}: ${studentInfo}`

        if (awaitingResponse.originalQuestion) {
            const content = baseContent + `\n💭 Message:\n${awaitingResponse.originalQuestion}`
            
            await ctx.reply(
                createMessageBox(getText(adminId, 'new_message'), content, adminId),
                {
                    parse_mode: 'MarkdownV2',
                    reply_markup: {
                        inline_keyboard: [
                            [{ text: getText(adminId, 'reply_button'), callback_data: `reply_${questionId}` }],
                        ],
                    },
                }
            )
        } else if (awaitingResponse.photoId) {
            const caption = createMessageBox(getText(adminId, 'new_message'), baseContent, adminId) + 
                          (awaitingResponse.caption ? `\n\n${getText(adminId, 'caption')}: ${awaitingResponse.caption}` : '')
            
            await ctx.telegram.sendPhoto(ctx.chat.id, awaitingResponse.photoId, {
                caption: caption,
                parse_mode: 'MarkdownV2',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: getText(adminId, 'reply_button'), callback_data: `reply_${questionId}` }],
                    ],
                },
            })
        } else if (awaitingResponse.videoId) {
            const caption = createMessageBox(getText(adminId, 'new_message'), baseContent, adminId) + 
                          (awaitingResponse.caption ? `\n\n${getText(adminId, 'caption')}: ${awaitingResponse.caption}` : '')
            
            await ctx.telegram.sendVideo(ctx.chat.id, awaitingResponse.videoId, {
                caption: caption,
                parse_mode: 'MarkdownV2',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: getText(adminId, 'reply_button'), callback_data: `reply_${questionId}` }],
                    ],
                },
            })
        }
        tempData.awaitingResponse.delete(adminId)
        await ctx.answerCbQuery(getText(adminId, 'answer_cancelled'))
    } else {
        await ctx.answerCbQuery('❌ Answer mode not active or expired.', { show_alert: true })
    }
})

bot.on(['text', 'photo', 'video'], async ctx => {
    const userId = ctx.from.id
    const messageText = ctx.message.text
    const messagePhoto = ctx.message.photo
    const messageVideo = ctx.message.video
    const messageCaption = ctx.message.caption

    if (isAdmin(userId)) {
        const awaitingResponse = tempData.awaitingResponse.get(userId)
        if (awaitingResponse) {
            await handleAdminResponse(ctx, awaitingResponse, messageText, messagePhoto, messageVideo, messageCaption)
            return
        }

        const content = `${getText(userId, 'admin_waiting')}\n\n` +
                       getText(userId, 'admin_instruction')

        await ctx.reply(
            createMessageBox('🛡️ Admin Panel', content, userId),
            {
                parse_mode: 'MarkdownV2',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: getText(userId, 'change_language'), callback_data: 'change_language' }],
                    ],
                },
            }
        )
        return
    }

    const pendingQuestion = tempData.pendingMessages.get(userId)
    if (!pendingQuestion || pendingQuestion.status !== 'waiting_question') {
        const content = `Press the button to ask a question:`

        await ctx.reply(
            createMessageBox('💬 Ask Question', content, userId),
            {
                parse_mode: 'MarkdownV2',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: getText(userId, 'ask_question'), callback_data: 'ask_question' }],
                    ],
                },
            }
        )
        return
    }

    const questionId = generateMessageId()
    const studentName = ctx.from.first_name || "Unknown"
    const studentUsername = ctx.from.username || "N/A"

    const messageData = {
        id: questionId,
        studentId: userId,
        studentName: studentName,
        studentUsername: studentUsername,
        originalQuestion: messageText,
        photoId: messagePhoto ? messagePhoto[messagePhoto.length - 1].file_id : null,
        videoId: messageVideo ? messageVideo.file_id : null,
        caption: messageCaption,
        timestamp: Date.now(),
        answered: false,
    }

    tempData.questionHistory.set(questionId, messageData)
    tempData.pendingMessages.delete(userId)

    let notificationsSent = 0
    let errors = []

    const studentInfo = studentUsername !== "N/A"
        ? `${studentName} (@${studentUsername})`
        : studentName

    for (const adminId of ADMIN_IDS) {
        try {
            const baseContent = `${getText(adminId, 'from')}: ${studentInfo}\n`

            if (messageText) {
                const content = baseContent + `💭 Message:\n${messageText}`
                await bot.telegram.sendMessage(
                    adminId,
                    createMessageBox(getText(adminId, 'new_message'), content, adminId),
                    {
                        parse_mode: 'MarkdownV2',
                        reply_markup: {
                            inline_keyboard: [
                                [{ text: getText(adminId, 'reply_button'), callback_data: `reply_${questionId}` }],
                            ],
                        },
                    }
                )
            } else if (messagePhoto) {
                const caption = createMessageBox(getText(adminId, 'new_message'), baseContent + `🖼️ ${getText(adminId, 'photo')}:`, adminId) + 
                              (messageCaption ? `\n\n${getText(adminId, 'caption')}: ${messageCaption}` : '')
                await bot.telegram.sendPhoto(
                    adminId,
                    messagePhoto[messagePhoto.length - 1].file_id,
                    {
                        caption: caption,
                        parse_mode: 'MarkdownV2',
                        reply_markup: {
                            inline_keyboard: [
                                [{ text: getText(adminId, 'reply_button'), callback_data: `reply_${questionId}` }],
                            ],
                        },
                    }
                )
            } else if (messageVideo) {
                const caption = createMessageBox(getText(adminId, 'new_message'), baseContent + `📹 ${getText(adminId, 'video')}:`, adminId) + 
                              (messageCaption ? `\n\n${getText(adminId, 'caption')}: ${messageCaption}` : '')
                await bot.telegram.sendVideo(
                    adminId,
                    messageVideo.file_id,
                    {
                        caption: caption,
                        parse_mode: 'MarkdownV2',
                        reply_markup: {
                            inline_keyboard: [
                                [{ text: getText(adminId, 'reply_button'), callback_data: `reply_${questionId}` }],
                            ],
                        },
                    }
                )
            }
            notificationsSent++
        } catch (error) {
            console.error(`Error sending to admin ${adminId}:`, error.message)
            errors.push(`Admin ${adminId}: ${error.message}`)
        }
    }

    let studentConfirmationContent = `${getText(userId, 'admins_notified')}: ${notificationsSent}\n` +
                                   `${getText(userId, 'next_question')}.`

    if (messageText) {
        studentConfirmationContent += `\n\n📤 Your question:\n${messageText}`
        await ctx.reply(
            createMessageBox(getText(userId, 'question_sent'), studentConfirmationContent, userId),
            {
                parse_mode: 'MarkdownV2',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: getText(userId, 'ask_again'), callback_data: 'ask_question' }],
                    ],
                },
            }
        )
    } else if (messagePhoto) {
        studentConfirmationContent += `\n\n📤 Your question (${getText(userId, 'photo')}):`
        const caption = createMessageBox(getText(userId, 'question_sent'), studentConfirmationContent, userId) + 
                       (messageCaption ? `\n${getText(userId, 'caption')}: ${messageCaption}` : '')
        await ctx.replyWithPhoto(messagePhoto[messagePhoto.length - 1].file_id, {
            caption: caption,
            parse_mode: 'MarkdownV2',
            reply_markup: {
                inline_keyboard: [
                    [{ text: getText(userId, 'ask_again'), callback_data: 'ask_question' }],
                ],
            },
        })
    } else if (messageVideo) {
        studentConfirmationContent += `\n\n📤 Your question (${getText(userId, 'video')}):`
        const caption = createMessageBox(getText(userId, 'question_sent'), studentConfirmationContent, userId) + 
                       (messageCaption ? `\n${getText(userId, 'caption')}: ${messageCaption}` : '')
        await ctx.replyWithVideo(messageVideo.file_id, {
            caption: caption,
            parse_mode: 'MarkdownV2',
            reply_markup: {
                inline_keyboard: [
                    [{ text: getText(userId, 'ask_again'), callback_data: 'ask_question' }],
                ],
            },
        })
    }
})

async function handleAdminResponse(ctx, awaitingResponse, responseText, responsePhoto, responseVideo, responseCaption) {
    const {
        studentId,
        questionId,
        originalQuestion,
        photoId,
        videoId,
        caption: originalCaption
    } = awaitingResponse

    try {
        let studentMessageContent = createMessageBox(getText(studentId, 'answer_received'), '', studentId) + '\n\n'

        if (originalQuestion) {
            studentMessageContent += `${getText(studentId, 'your_question')}:\n${originalQuestion}\n\n`
        } else if (photoId) {
            await bot.telegram.sendPhoto(studentId, photoId, {
                caption: `${getText(studentId, 'your_question')} (${getText(studentId, 'photo')})${originalCaption ? `\n${getText(studentId, 'caption')}: ${originalCaption}` : ''}`,
                parse_mode: 'MarkdownV2'
            })
        } else if (videoId) {
            await bot.telegram.sendVideo(studentId, videoId, {
                caption: `${getText(studentId, 'your_question')} (${getText(studentId, 'video')})${originalCaption ? `\n${getText(studentId, 'caption')}: ${originalCaption}` : ''}`,
                parse_mode: 'MarkdownV2'
            })
        }

        if (responseText) {
            studentMessageContent += `${getText(studentId, 'admin_answer')}:\n${responseText}\n`
        } else if (responsePhoto) {
            studentMessageContent += `${getText(studentId, 'admin_answer')} (${getText(studentId, 'photo')}${responseCaption ? ` ${getText(studentId, 'with_caption')}` : ''}):\n`
        } else if (responseVideo) {
            studentMessageContent += `${getText(studentId, 'admin_answer')} (${getText(studentId, 'video')}${responseCaption ? ` ${getText(studentId, 'with_caption')}` : ''}):\n`
        }

        const replyMarkup = {
            inline_keyboard: [
                [{ text: getText(studentId, 'ask_again'), callback_data: 'ask_question' }],
            ],
        }

        if (responseText) {
            await bot.telegram.sendMessage(studentId, studentMessageContent.trim(), {
                reply_markup: replyMarkup,
                parse_mode: 'MarkdownV2'
            })
        } else if (responsePhoto) {
            await bot.telegram.sendPhoto(studentId, responsePhoto[responsePhoto.length - 1].file_id, {
                caption: studentMessageContent.trim() + (responseCaption ? `\n${getText(studentId, 'caption')}: ${responseCaption}` : ''),
                reply_markup: replyMarkup,
                parse_mode: 'MarkdownV2'
            })
        } else if (responseVideo) {
            await bot.telegram.sendVideo(studentId, responseVideo.file_id, {
                caption: studentMessageContent.trim() + (responseCaption ? `\n${getText(studentId, 'caption')}: ${responseCaption}` : ''),
                reply_markup: replyMarkup,
                parse_mode: 'MarkdownV2'
            })
        }

        const adminId = ctx.from.id
        let adminConfirmationContent = `${getText(adminId, 'from')}: ${awaitingResponse.studentName}${awaitingResponse.studentUsername !== "N/A" ? ` (@${awaitingResponse.studentUsername})` : ''}\n`

        if (responseText) {
            adminConfirmationContent += `📤 Your answer:\n${responseText}\n`
            await ctx.reply(
                createMessageBox(getText(adminId, 'answer_sent'), adminConfirmationContent.trim(), adminId),
                { parse_mode: 'MarkdownV2' }
            )
        } else if (responsePhoto) {
            adminConfirmationContent += `📤 Your answer (${getText(adminId, 'photo')}):\n`
            const caption = createMessageBox(getText(adminId, 'answer_sent'), adminConfirmationContent.trim(), adminId) + 
                          (responseCaption ? `\n${getText(adminId, 'caption')}: ${responseCaption}` : '')
            await ctx.replyWithPhoto(responsePhoto[responsePhoto.length - 1].file_id, {
                caption: caption,
                parse_mode: 'MarkdownV2'
            })
        } else if (responseVideo) {
            adminConfirmationContent += `📤 Your answer (${getText(adminId, 'video')}):\n`
            const caption = createMessageBox(getText(adminId, 'answer_sent'), adminConfirmationContent.trim(), adminId) + 
                          (responseCaption ? `\n${getText(adminId, 'caption')}: ${responseCaption}` : '')
            await ctx.replyWithVideo(responseVideo.file_id, {
                caption: caption,
                parse_mode: 'MarkdownV2'
            })
        }

        tempData.awaitingResponse.delete(ctx.from.id)
    } catch (error) {
        console.error(`Error sending answer to user ${studentId}:`, error)

        let errorMessage
        if (error.code === 403) {
            errorMessage = getText(ctx.from.id, 'user_blocked')
        } else if (error.code === 400) {
            errorMessage = getText(ctx.from.id, 'invalid_request')
        } else {
            errorMessage = getText(ctx.from.id, 'technical_error')
        }

        const content = `${errorMessage}\n\n${getText(ctx.from.id, 'contact_other_way')}`

        await ctx.reply(
            createMessageBox(getText(ctx.from.id, 'send_error'), content, ctx.from.id),
            { parse_mode: 'MarkdownV2' }
        )

        tempData.awaitingResponse.delete(ctx.from.id)
    }
}

bot.catch((err, ctx) => {
    console.error('Bot error:', err)
    if (ctx.reply) {
        const userId = ctx.from?.id
        ctx.reply(createMessageBox('❌ Error', getText(userId, 'error_occurred'), userId))
    }
})

bot.launch().then(() => {
    console.log('🚀 Bot started successfully!')
    console.log(`👥 Admins: ${ADMIN_IDS.join(', ')}`)
})

process.once('SIGINT', () => bot.stop('SIGINT'))
process.once('SIGTERM', () => bot.stop('SIGTERM'))