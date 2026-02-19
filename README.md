# Chat Navigator for SillyTavern

A compact extension for navigating long chats in SillyTavern with ease.

## ✨ Features

- 📄 **Page Navigation** - Shows ONLY 50 messages at a time
- 🔢 **Jump to Message** - Instant navigation to any message number
- ⏪⏩ **Quick Navigation** - Jump to start/end with one click
- 🎨 **Compact Panel** - Styled like Chat Tracker
- 🔄 **Collapsible** - Minimizes to a small icon
- 🖱️ **Draggable** - Move the panel anywhere
- ⌨️ **Hotkeys** - Keyboard shortcuts for navigation
- 💡 **Highlight** - Smooth animation when jumping to messages

## ❗ Why You Need This

**Problem:** SillyTavern accumulates messages when scrolling:
- Shows 200-250 → 150-250 → 100-250 (keeps adding)
- Lags on large chats (1000+ messages)
- Difficult to re-read old conversations

**Solution:** Chat Navigator replaces instead of accumulating:
- Shows 200-250 → 150-200 → 100-150 (only 50 messages)
- Fast performance regardless of chat size
- Easy navigation through entire chat history

### Interface

```
┌─────────────────┐
│ 🧭        ▼     │  ← Collapse button
├─────────────────┤
│ NAVIGATOR   OFF │  ← Toggle on/off
├─────────────────┤
│ Messages        │
│   201-250/1000  │  ← Current position
├─────────────────┤
│ Page            │
│      5/20       │  ← Current page
├─────────────────┤
│ NAVIGATION      │
│ ⏮ ◀ ▶ ⏭       │  ← Navigation buttons
├─────────────────┤
│ JUMP TO #       │
│ [123] →         │  ← Jump to message
└─────────────────┘
```

### Main Actions

1. **Turn On** - Click "OFF" → becomes "ON"
2. **Navigate** - Use buttons ⏮◀▶⏭
3. **Jump** - Enter message number, click →
4. **Collapse** - Click ▼ (becomes small icon)
5. **Move** - Drag the panel anywhere

### Hotkeys

- `Ctrl + ←` - Previous page
- `Ctrl + →` - Next page
- `Ctrl + Home` - Jump to start
- `Ctrl + End` - Jump to end

## 📋 Usage Examples

### Example 1: Re-read Chat Beginning

You have a 2000-message chat and want to re-read from the start:

1. Turn on Navigator (OFF → ON)
2. Click ⏮ (jump to start)
3. Read messages 1-50
4. Press ▶ for next pages

### Example 2: Find Specific Moment

You remember something important around message #750:

1. Turn on Navigator
2. Enter `750` in the field
3. Press → or Enter
4. Message #750 will be highlighted for 2 seconds

## ⚙️ Configuration

### Change Messages Per Page

Open `index.js` and modify:

```javascript
const MESSAGES_PER_PAGE = 50; // Change to desired number
```

For example: `MESSAGES_PER_PAGE = 100` for 100 messages per page.


## 🙏 Acknowledgments

- **Interface inspired by:** [Chat Tracker](https://github.com/SunKatz05/Chat-Tracker-ST) by Sunrize


Enjoy! 🚀
