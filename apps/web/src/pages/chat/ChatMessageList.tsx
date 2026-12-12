import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Fab from '@mui/material/Fab';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { observer } from 'mobx-react-lite';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ChatPageModel } from '../../models/ChatPageModel';
import type { ChatStore } from '../../models/ChatStore';
import { MessageBubble } from './MessageBubble';
import type { JSX } from 'react';

/**
 * Nachrichtenliste samt „Agent arbeitet"-Bubble, Auto-Scroll und Pfeil ans Ende. Eigener
 * Observer: Streaming-Deltas und neue Nachrichten rendern nur diese Liste neu,
 * nicht die ganze Seite (Kopfzeile, Eingabe, Preview).
 */
export const ChatMessageList = observer(function ChatMessageList({
  model,
  chatStore,
}: {
  model: ChatPageModel;
  chatStore: ChatStore;
}): JSX.Element {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const scroll = model.scroll;

  // Dem Ende folgen, solange der Nutzer nicht hochgescrollt hat (reiner
  // View-Effekt; die Entscheidung trifft das ChatScrollModel). Layout-Effekt:
  // so steht die Liste schon beim Zeichnen am Ende, und ein Scroll-Ereignis
  // sieht nie den Zwischenstand „Inhalt gewachsen, noch nicht nachgescrollt".
  const messageCount = chatStore.messages.length;
  const lastContentLength = chatStore.messages[messageCount - 1]?.content.length ?? 0;
  const following = scroll.following;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (following && el !== null) el.scrollTop = el.scrollHeight;
  }, [messageCount, lastContentLength, following]);

  // Höhenänderungen ohne neue Nachricht (Arbeits-Bubble, Fenstergröße,
  // wachsende Eingabe) — auch dann am Ende bleiben.
  useEffect(() => {
    const el = scrollRef.current;
    const content = contentRef.current;
    if (el === null || content === null || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (scroll.following) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    observer.observe(content);
    return () => observer.disconnect();
  }, [scroll]);

  return (
    // Eigener Rahmen: die Liste scrollt in sich (flex-Basis 0 → sie bestimmt
    // nie die Höhe der Spalte), der Pfeil schwebt darüber.
    <Box sx={{ position: 'relative', flex: '1 1 0', minHeight: 0, display: 'flex' }}>
      <Box
        ref={scrollRef}
        data-testselector="chat-scroll"
        onScroll={(event) => scroll.onScroll(event.currentTarget)}
        sx={{
          flex: '1 1 0',
          minWidth: 0,
          overflowY: 'auto',
          // Am Listenende nicht ans Fenster weiterreichen.
          overscrollBehavior: 'contain',
          p: 2,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Stack spacing={1.5} ref={contentRef}>
          {messageCount === 0 && (
            <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center' }}>
              Noch keine Nachrichten — beschreibe dem Agenten, was er bauen soll.
            </Typography>
          )}
          {chatStore.messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
          {chatStore.showWorkingIndicator && (
            <Box
              sx={{ display: 'flex', justifyContent: 'flex-start' }}
              data-testselector="chat-working"
            >
              <Paper variant="outlined" sx={{ px: 2, py: 1 }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  <CircularProgress size={14} />
                  <Typography variant="body2" color="textSecondary">
                    {model.workingLabel}
                  </Typography>
                </Stack>
              </Paper>
            </Box>
          )}
        </Stack>
      </Box>
      {scroll.showJumpToEnd && (
        <Fab
          size="small"
          color="primary"
          aria-label="Zum Ende des Chats"
          onClick={scroll.jumpToEnd}
          data-testselector="chat-scroll-to-end"
          sx={{ position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)' }}
        >
          <KeyboardArrowDownIcon />
        </Fab>
      )}
    </Box>
  );
});
