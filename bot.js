require('dotenv').config()
const { Telegraf, Markup } = require('telegraf')
const crypto = require('crypto')

const bot = new Telegraf(process.env.BOT_TOKEN)

// Parse admin IDs from environment variables
const ADMIN_IDS = process.env.ADMIN_CHAT_IDS
    ? process.env.ADMIN_CHAT_IDS.split(',').map(id => parseInt(id.trim()))
    : []
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default_encryption_key'

// Basic sanity checks for required environment variables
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

// Temporary data storage in memory
const tempData = {
    pendingMessages: new Map(), // Stores users who are in the process of asking a question
    messageCounter: 0, // Simple counter for unique question IDs
    awaitingResponse: new Map(), // Stores admins who are in the process of replying
    questionHistory: new Map(), // Stores history of questions for later reference
    userLanguages: new Map(), // Stores user language preferences
}

// Language packs for localization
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

// Helper functions for localization and utility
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

// Corrected MarkdownV2 escape function
function escapeMarkdownV2(text) {
    if (!text) return ''
    // Escape all characters reserved in MarkdownV2
    return text.replace(/[_*[\]()~`>#+=|{}.!-]/g, '\\$&')
}

// Creates a formatted message box using MarkdownV2
function createMessageBox(title, content = '') {
    const escapedTitle = escapeMarkdownV2(title)
    let message = `*${escapedTitle}*`

    if (content) {
        const escapedContent = escapeMarkdownV2(content)
        message += `\n\n${escapedContent}`
    }

    return message
}

// Improved logging for all user actions
function logUserAction(ctx, action = '') {
    const userId = ctx.from?.id
    const username = ctx.from?.username ? `@${ctx.from.username}` : 'N/A'
    const firstName = ctx.from?.first_name || 'N/A'
    const userType = isAdmin(userId) ? 'ADMIN' : 'USER'
    
    const messageType = ctx.message?.text ? 'TEXT' : 
                          ctx.message?.photo ? 'PHOTO' : 
                          ctx.message?.video ? 'VIDEO' : 
                          ctx.callbackQuery ? 'CALLBACK' : 'UNKNOWN'
    
    const actionText = action || 
                       ctx.message?.text?.substring(0, 50) || 
                       ctx.callbackQuery?.data || 
                       messageType
    
    console.log(`[${new Date().toISOString()}] ${userType} | ID: ${userId} | ${username} | ${firstName} | ${messageType}: ${actionText}`)
}

// Use a middleware to log all incoming actions
bot.use(async (ctx, next) => {
    logUserAction(ctx)
    return next()
})

// Command to change language
bot.command('language', async ctx => {
    logUserAction(ctx, '/language command')
    
    try {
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
    } catch (error) {
        console.error('Error in /language command:', error)
        await ctx.reply('❌ Произошла ошибка / An error occurred')
    }
})

// Action for changing to English
bot.action('lang_en', async ctx => {
    const userId = ctx.from.id
    setUserLanguage(userId, 'en')
    
    try {
        await ctx.reply(
            createMessageBox('✅ Language Changed', getText(userId, 'language_changed')),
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
    } catch (error) {
        console.error('Error in lang_en action:', error)
        await ctx.answerCbQuery('Error occurred')
    }
})

// Action for changing to Russian
bot.action('lang_ru', async ctx => {
    const userId = ctx.from.id
    setUserLanguage(userId, 'ru')
    
    try {
        await ctx.reply(
            createMessageBox('✅ Язык изменен', getText(userId, 'language_changed')),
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
    } catch (error) {
        console.error('Error in lang_ru action:', error)
        await ctx.answerCbQuery('Ошибка')
    }
})

// Command to show user/chat IDs
bot.command('myid', async ctx => {
    const userId = ctx.from.id
    const chatId = ctx.chat.id
    const username = ctx.from.username || 'N/A'
    const firstName = ctx.from.first_name || 'N/A'
    
    logUserAction(ctx, '/myid command')

    const content = `👤 User ID: ${userId}\n💬 Chat ID: ${chatId}\n👤 ${getText(userId, 'username')}: @${username}\n📝 ${getText(userId, 'name')}: ${firstName}\n\n📋 For admin setup, use Chat ID`

    try {
        await ctx.reply(
            createMessageBox(getText(userId, 'user_data'), content),
            { parse_mode: 'MarkdownV2' }
        )
    } catch (error) {
        console.error('Error in /myid command:', error)
        await ctx.reply('❌ Ошибка получения данных / Error getting data')
    }
})

// Command to show admin status
bot.command('status', async ctx => {
    const userId = ctx.from.id
    const chatId = ctx.chat.id
    const isUserAdmin = isAdmin(userId)
    const isChatAdmin = isAdmin(chatId)
    
    logUserAction(ctx, '/status command')

    const content = `👤 User ID: ${userId}\n💬 Chat ID: ${chatId}\n🔑 ${getText(userId, 'admin_by_user_id')}: ${isUserAdmin ? '✅' : '❌'}\n🔑 ${getText(userId, 'admin_by_chat_id')}: ${isChatAdmin ? '✅' : '❌'}\n\n📋 ${getText(userId, 'configured_admins')}: ${ADMIN_IDS.join(', ')}`

    try {
        await ctx.reply(
            createMessageBox(getText(userId, 'status_info'), content),
            { parse_mode: 'MarkdownV2' }
        )
    } catch (error) {
        console.error('Error in /status command:', error)
        await ctx.reply('❌ Ошибка получения статуса / Error getting status')
    }
})

// Start command handler
bot.start(async ctx => {
    const userId = ctx.from.id
    const chatId = ctx.chat.id
    
    logUserAction(ctx, '/start command')

    try {
        if (isAdmin(userId) || isAdmin(chatId)) {
            const content = `${getText(userId, 'admin_panel_active')}\n\n${getText(userId, 'your_chat_id')}: ${chatId}`
            
            await ctx.reply(
                createMessageBox(getText(userId, 'welcome_admin'), content),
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
            const content = `📚 Welcome to the Admin-User Communication Bot!\n\n🔹 Press the button to ask a question:`
            
            await ctx.reply(
                createMessageBox(getText(userId, 'welcome_user'), content),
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
    } catch (error) {
        console.error('Error in /start command:', error)
        await ctx.reply('❌ Ошибка запуска / Startup error')
    }
})

// Action to trigger language change menu
bot.action('change_language', async ctx => {
    try {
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
    } catch (error) {
        console.error('Error in change_language action:', error)
        await ctx.answerCbQuery('Error occurred')
    }
})

// Action for a user to start asking a question
bot.action('ask_question', async ctx => {
    const userId = ctx.from.id

    if (isAdmin(userId)) {
        await ctx.answerCbQuery(getText(userId, 'admin_error'), { show_alert: true })
        return
    }

    const content = getText(userId, 'write_question_desc')

    try {
        await ctx.reply(
            createMessageBox(getText(userId, 'write_question'), content),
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
        // Set the user's status to 'waiting_question'
        tempData.pendingMessages.set(userId, {
            status: 'waiting_question',
            timestamp: Date.now(),
        })
        await ctx.answerCbQuery()
    } catch (error) {
        console.error('Error in ask_question action:', error)
        await ctx.answerCbQuery('Error occurred')
    }
})

// Action to cancel a pending question
bot.action('cancel_question', async ctx => {
    const userId = ctx.from.id
    tempData.pendingMessages.delete(userId)

    const content = `${getText(userId, 'ask_again')}:`

    try {
        await ctx.reply(
            createMessageBox(getText(userId, 'question_cancelled'), content),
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
    } catch (error) {
        console.error('Error in cancel_question action:', error)
        await ctx.answerCbQuery('Error occurred')
    }
})

// Action for an admin to reply to a question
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

    // Set the admin's status to 'awaitingResponse'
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
        questionContent = `🖼️ Question (${getText(adminId, 'photo')}${questionData.caption ? ` ${getText(adminId, 'with_caption')}` : ''}):\n\n`
    } else if (questionData.videoId) {
        questionContent = `📹 Question (${getText(adminId, 'video')}${questionData.caption ? ` ${getText(adminId, 'with_caption')}` : ''}):\n\n`
    }

    const content = `${getText(adminId, 'from')}: ${studentInfo}\n${questionContent}📝 ${getText(adminId, 'write_next_message')}`

    try {
        await ctx.reply(
            createMessageBox(getText(adminId, 'answer_mode'), content),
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
    } catch (error) {
        console.error('Error in reply action:', error)
        await ctx.answerCbQuery('Error occurred')
    }
})

// Action to cancel a pending reply
bot.action(/cancel_reply_(\d+)/, async ctx => {
    const questionId = parseInt(ctx.match[1])
    const adminId = ctx.from.id

    const awaitingResponse = tempData.awaitingResponse.get(adminId)
    if (awaitingResponse && awaitingResponse.questionId === questionId) {
        const studentInfo = awaitingResponse.studentUsername !== "N/A"
            ? `${awaitingResponse.studentName} (@${awaitingResponse.studentUsername})`
            : awaitingResponse.studentName

        const baseContent = `${getText(adminId, 'from')}: ${studentInfo}`

        try {
            if (awaitingResponse.originalQuestion) {
                const content = baseContent + `\n💭 Message:\n${awaitingResponse.originalQuestion}`
                
                await ctx.reply(
                    createMessageBox(getText(adminId, 'new_message'), content),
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
                const caption = createMessageBox(getText(adminId, 'new_message'), baseContent) + 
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
                const caption = createMessageBox(getText(adminId, 'new_message'), baseContent) + 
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
        } catch (error) {
            console.error('Error in cancel_reply action:', error)
            await ctx.answerCbQuery('Error occurred')
        }
    } else {
        await ctx.answerCbQuery('❌ Answer mode not active or expired.', { show_alert: true })
    }
})

/**
 * Handles replies from an administrator to a user's question.
 * @param {import('telegraf').Context} ctx The Telegraf context object.
 * @param {object} awaitingResponse The object containing details of the question being answered.
 * @param {string|undefined} messageText The text of the admin's reply.
 * @param {import('telegraf').PhotoSize[]|undefined} messagePhoto The photos in the admin's reply.
 * @param {import('telegraf').Video|undefined} messageVideo The video in the admin's reply.
 * @param {string|undefined} messageCaption The caption for the photo/video.
 */
async function handleAdminResponse(ctx, awaitingResponse, messageText, messagePhoto, messageVideo, messageCaption) {
    const adminId = ctx.from.id
    const studentId = awaitingResponse.studentId
    const questionId = awaitingResponse.questionId

    const caption = createMessageBox(getText(studentId, 'admin_answer'), messageCaption)

    try {
        if (messageText) {
            const content = `${getText(studentId, 'answer_received')}\n\n${messageText}`
            await bot.telegram.sendMessage(
                studentId,
                createMessageBox(getText(studentId, 'admin_answer'), content),
                {
                    parse_mode: 'MarkdownV2',
                    reply_markup: {
                        inline_keyboard: [
                            [{ text: getText(studentId, 'ask_again'), callback_data: 'ask_question' }],
                        ],
                    },
                }
            )
        } else if (messagePhoto) {
            await bot.telegram.sendPhoto(
                studentId,
                messagePhoto[messagePhoto.length - 1].file_id,
                {
                    caption: caption,
                    parse_mode: 'MarkdownV2',
                    reply_markup: {
                        inline_keyboard: [
                            [{ text: getText(studentId, 'ask_again'), callback_data: 'ask_question' }],
                        ],
                    },
                }
            )
        } else if (messageVideo) {
            await bot.telegram.sendVideo(
                studentId,
                messageVideo.file_id,
                {
                    caption: caption,
                    parse_mode: 'MarkdownV2',
                    reply_markup: {
                        inline_keyboard: [
                            [{ text: getText(studentId, 'ask_again'), callback_data: 'ask_question' }],
                        ],
                    },
                }
            )
        }

        // Clean up and notify the admin
        tempData.awaitingResponse.delete(adminId)
        tempData.questionHistory.delete(questionId)

        await ctx.reply(
            createMessageBox(getText(adminId, 'answer_sent')),
            { parse_mode: 'MarkdownV2' }
        )
    } catch (error) {
        console.error(`Error sending reply to user ${studentId}:`, error)

        let errorText = getText(adminId, 'technical_error')
        if (error.code === 403) {
            errorText = getText(adminId, 'user_blocked')
        } else if (error.code === 400) {
            errorText = getText(adminId, 'invalid_request')
        }

        const errorMessage = `${getText(adminId, 'send_error')}\n\n${errorText}\n\n${getText(adminId, 'contact_other_way')}`

        await ctx.reply(
            createMessageBox(getText(adminId, 'send_error'), errorMessage),
            { parse_mode: 'MarkdownV2' }
        )
        // Clean up even if there's an error
        tempData.awaitingResponse.delete(adminId)
        tempData.questionHistory.delete(questionId)
    }
}

// Main message handler for all message types
bot.on(['text', 'photo', 'video'], async ctx => {
    const userId = ctx.from.id
    const messageText = ctx.message.text
    const messagePhoto = ctx.message.photo
    const messageVideo = ctx.message.video
    const messageCaption = ctx.message.caption

    try {
        if (isAdmin(userId)) {
            // Check if the admin is in reply mode
            const awaitingResponse = tempData.awaitingResponse.get(userId)
            if (awaitingResponse) {
                await handleAdminResponse(ctx, awaitingResponse, messageText, messagePhoto, messageVideo, messageCaption)
                return
            }

            // If not in reply mode, send a default message to the admin
            const content = `${getText(userId, 'admin_waiting')}\n\n${getText(userId, 'admin_instruction')}`
            await ctx.reply(
                createMessageBox('🛡️ Admin Panel', content),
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

        // If the user is a regular user and is in question mode
        const pendingQuestion = tempData.pendingMessages.get(userId)
        if (!pendingQuestion || pendingQuestion.status !== 'waiting_question') {
            const content = `Press the button to ask a question:`

            await ctx.reply(
                createMessageBox('💬 Ask Question', content),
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

        // Process the user's question and send to admins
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

        const studentInfo = studentUsername !== "N/A"
            ? `${studentName} (@${studentUsername})`
            : studentName

        let notificationsSent = 0
        for (const adminId of ADMIN_IDS) {
            try {
                const baseContent = `${getText(adminId, 'from')}: ${studentInfo}`

                if (messageText) {
                    const content = baseContent + `\n💭 Message:\n${messageText}`
                    await bot.telegram.sendMessage(
                        adminId,
                        createMessageBox(getText(adminId, 'new_message'), content),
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
                    const caption = createMessageBox(getText(adminId, 'new_message'), baseContent + `\n🖼️ ${getText(adminId, 'photo')}:`) + 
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
                    const caption = createMessageBox(getText(adminId, 'new_message'), baseContent + `\n📹 ${getText(adminId, 'video')}:`) + 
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
                console.error(`Error sending message to admin ${adminId}:`, error)
            }
        }
        
        await ctx.reply(
            createMessageBox(
                getText(userId, 'question_sent'), 
                `${getText(userId, 'admins_notified')}: ${notificationsSent}.\n${getText(userId, 'next_question')}`
            ),
            {
                parse_mode: 'MarkdownV2',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: getText(userId, 'ask_question'), callback_data: 'ask_question' }],
                    ],
                },
            }
        )
    } catch (error) {
        console.error('Error in general message handler:', error)
        await ctx.reply(createMessageBox(getText(userId, 'error_occurred')), { parse_mode: 'MarkdownV2' })
    }
})

// Launch the bot
bot.launch()
.then(() => {
    console.log('🎉 Bot started successfully!')
})
.catch(error => {
    console.error('❌ Failed to start the bot:', error)
})

// Enable graceful stop
process.once('SIGINT', () => bot.stop('SIGINT'))
process.once('SIGTERM', () => bot.stop('SIGTERM'))
