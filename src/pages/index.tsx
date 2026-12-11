import { replyForSpeech, replySentenceEnd } from "@/features/messages/replyText";
import type { ChatSource } from "@/lib/navichanChatSources";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import VrmViewer from "@/components/vrmViewer";
import { NavichanStartCard } from "@/components/navichanStartCard";
import { NavichanNameBadge } from "@/components/navichanNameBadge";
import { AssistantText } from "@/components/assistantText";
import badgeStyles from "@/styles/navichanBadge.module.css";
import { defaultStartScreen, parseStartScreen } from "@/lib/navichanStartScreen";
import startStyles from "@/styles/navichanStart.module.css";
import { ViewerContext } from "@/features/vrmViewer/viewerContext";
import {
  Message,
  textsToScreenplay,
  Screenplay,
} from "@/features/messages/messages";
import { speakCharacter } from "@/features/messages/speakCharacter";
import { MessageInputContainer } from "@/components/messageInputContainer";
import { SYSTEM_PROMPT } from "@/features/constants/systemPromptConstants";
import { KoeiroParam, DEFAULT_KOEIRO_PARAM } from "@/features/constants/koeiroParam";
import { getChatResponseStream } from "@/features/chat/openAiChat";
import { M_PLUS_2, Montserrat } from "next/font/google";
import { Introduction } from "@/components/introduction";
import { Menu } from "@/components/menu";
import { GitHubLink } from "@/components/githubLink";
import { Meta } from "@/components/meta";
import { ElevenLabsParam, DEFAULT_ELEVEN_LABS_PARAM } from "@/features/constants/elevenLabsParam";
import { buildUrl } from "@/utils/buildUrl";
import { websocketService } from '../services/websocketService';
import { MessageMiddleOut } from "@/features/messages/messageMiddleOut";

const m_plus_2 = M_PLUS_2({
  variable: "--font-m-plus-2",
  display: "swap",
  preload: false,
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  display: "swap",
  subsets: ["latin"],
});

type LLMCallbackResult = {
  processed: boolean;
  error?: string;
};

export default function Home() {
  const { viewer } = useContext(ViewerContext);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const [showChatLog, setShowChatLog] = useState(false);
  const [startState, setStartState] = useState<"initial" | "loading" | "ready" | "error">("initial");
  const [startScreen, setStartScreen] = useState<typeof defaultStartScreen | null>(null);

  const [avatarUrl, setAvatarUrl] = useState<string | null | undefined>(undefined);
  const [textOnly, setTextOnly] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 4000);
    const startScreenRequest = fetch(buildUrl("/api/start-screen/"), { signal: controller.signal })
      .then(async (response) => response.ok ? parseStartScreen(await response.json()) : null)
      .catch(() => null)
      .then((settings) => {
        if (active) setStartScreen(settings ?? defaultStartScreen);
      });
    const avatarRequest = fetch(buildUrl("/api/avatar/"), { signal: controller.signal })
      .then(async (response) => response.ok ? (await response.json()).url : null)
      .catch(() => null)
      .then((url) => {
        if (active) setAvatarUrl(typeof url === "string" ? url : null);
      });
    void Promise.all([startScreenRequest, avatarRequest]).finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (startState === "ready") chatRef.current?.focus();
  }, [startState]);

  async function startReception() {
    const canvas = canvasRef.current;
    if (!canvas || startState === "loading" || startState === "ready") return;
    if (!avatarUrl) {
      setTextOnly(true);
      setStartState("ready");
      return;
    }
    setStartState("loading");
    try {
      if (!viewer.isReady) viewer.setup(canvas);
      const url = avatarUrl.startsWith("/") ? buildUrl(avatarUrl) : avatarUrl;
      await viewer.loadVrm(url);
      setStartState("ready");
    } catch (error) {
      console.error("Unable to start Navichan", error);
      setStartState("error");
    }
  }


  const [systemPrompt, setSystemPrompt] = useState(SYSTEM_PROMPT);
  const [openAiKey, setOpenAiKey] = useState("");
  const [elevenLabsKey, setElevenLabsKey] = useState("");
  const [elevenLabsParam, setElevenLabsParam] = useState<ElevenLabsParam>(DEFAULT_ELEVEN_LABS_PARAM);
  const [koeiroParam, setKoeiroParam] = useState<KoeiroParam>(DEFAULT_KOEIRO_PARAM);
  const [chatProcessing, setChatProcessing] = useState(false);
  const [chatLog, setChatLog] = useState<Message[]>([]);
  const [assistantMessage, setAssistantMessage] = useState("");
  const [assistantSources, setAssistantSources] = useState<ChatSource[]>([]);
  const hasDisplayedReply = useRef(false);
  const [backgroundImage, setBackgroundImage] = useState<string>('');
  const [restreamTokens, setRestreamTokens] = useState<any>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  // needed because AI speaking could involve multiple audios being played in sequence
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [openRouterKey, setOpenRouterKey] = useState<string>(() => {
    // Try to load from localStorage on initial render
    if (typeof window !== 'undefined') {
      return localStorage.getItem('openRouterKey') || '';
    }
    return '';
  });

  useEffect(() => {
    if (window.localStorage.getItem("chatVRMParams")) {
      const params = JSON.parse(
        window.localStorage.getItem("chatVRMParams") as string
      );
      setSystemPrompt(params.systemPrompt);
      setElevenLabsParam(params.elevenLabsParam);
      setChatLog(params.chatLog);
    }
    if (window.localStorage.getItem("elevenLabsKey")) {
      const key = window.localStorage.getItem("elevenLabsKey") as string;
      setElevenLabsKey(key);
    }
    // load openrouter key from localStorage
    const savedOpenRouterKey = localStorage.getItem('openRouterKey');
    if (savedOpenRouterKey) {
      setOpenRouterKey(savedOpenRouterKey);
    }
    const savedBackground = localStorage.getItem('backgroundImage');
    if (savedBackground) {
      setBackgroundImage(savedBackground);
    }
  }, []);

  useEffect(() => {
    process.nextTick(() => {
      window.localStorage.setItem(
        "chatVRMParams",
        JSON.stringify({ systemPrompt, elevenLabsParam, chatLog })
      )

      // store separately to be backward compatible with local storage data
      window.localStorage.setItem("elevenLabsKey", elevenLabsKey);
    }
    );
  }, [systemPrompt, elevenLabsParam, chatLog]);

  useEffect(() => {
    if (backgroundImage) {
      document.body.style.backgroundImage = `url(${backgroundImage})`;
      // document.body.style.backgroundSize = 'cover';
      // document.body.style.backgroundPosition = 'center';
    } else {
      document.body.style.backgroundImage = `url(${buildUrl("/bg-c.png")})`;
    }
  }, [backgroundImage]);

  const handleChangeChatLog = useCallback(
    (targetIndex: number, text: string) => {
      const newChatLog = chatLog.map((v: Message, i) => {
        return i === targetIndex ? { role: v.role, content: text } : v;
      });

      setChatLog(newChatLog);
    },
    [chatLog]
  );

  /**
   * 返答の音声を再生する
   */
  const handleSpeakAi = useCallback(
    async (
      screenplay: Screenplay,
      elevenLabsKey: string,
      elevenLabsParam: ElevenLabsParam,
      onStart?: () => void,
      onEnd?: () => void
    ) => {
      if (!viewer.model?.vrm) return;
      setIsAISpeaking(true);  // Set speaking state before starting
      try {
        await speakCharacter(
          screenplay, 
          elevenLabsKey, 
          elevenLabsParam, 
          viewer, 
          () => {
            setIsPlayingAudio(true);
            console.log('audio playback started');
            onStart?.();
          }, 
          () => {
            setIsPlayingAudio(false);
            console.log('audio playback completed');
            onEnd?.();
          }
        );
      } catch (error) {
        console.error('Error during AI speech:', error);
      } finally {
        setIsAISpeaking(false);  // Ensure speaking state is reset even if there's an error
      }
    },
    [viewer]
  );

  /**
   * アシスタントとの会話を行う
   */
  const handleSendChat = useCallback(
    async (text: string) => {
      const newMessage = text;
      if (!newMessage?.trim()) return;

      setChatProcessing(true);
      setAssistantSources([]);
      // Add user's message to chat log
      const messageLog: Message[] = [
        ...chatLog,
        { role: "user", content: newMessage },
      ];
      setChatLog(messageLog);

      // Process messages through MessageMiddleOut
      const messageProcessor = new MessageMiddleOut();
      const processedMessages = messageProcessor.process([
        {
          role: "system",
          content: systemPrompt,
        },
        ...messageLog,
      ]);

      let localOpenRouterKey = openRouterKey;
      if (!localOpenRouterKey) {
        // fallback to free key for users to try things out
        localOpenRouterKey = process.env.NEXT_PUBLIC_OPENROUTER_API_KEY!;
      }

      const greetingRequest = hasDisplayedReply.current
        ? Promise.resolve("")
        : fetch(buildUrl("/api/greeting/"))
            .then((response) => response.ok ? response.json() : null)
            .then((data) => typeof data?.greeting === "string" ? data.greeting : "")
            .catch(() => "");

      const stream = await getChatResponseStream(processedMessages, openAiKey, localOpenRouterKey, setAssistantSources).catch(
        (e) => {
          console.error(e);
          return null;
        }
      );
      if (stream == null) {
        setChatProcessing(false);
        return;
      }

      const reader = stream.getReader();
      let receivedMessage = "";
      let aiTextLog = "";
      let tag = "";
      let firstSpeechTag = "";
      let replyGreeting: string | undefined;
      const sentences: string[] = [];

      async function publishSentence(rawSentence: string) {
        const sentence = rawSentence.trim();
        if (!sentence) return;
        if (!sentences.length) firstSpeechTag = tag;
        sentences.push(sentence);
        aiTextLog += `${tag} ${sentence} `;

        if (replyGreeting === undefined) {
          const greeting = await greetingRequest;
          replyGreeting = hasDisplayedReply.current ? "" : greeting;
          hasDisplayedReply.current = true;
        }
        const reply = sentences.join(" ");
        setAssistantMessage(replyGreeting ? `${replyGreeting} ${reply}` : reply);
      }

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (value) receivedMessage += value;

          while (receivedMessage.trim()) {
            receivedMessage = receivedMessage.trimStart();
            const tagMatch = receivedMessage.match(/^\[([a-zA-Z]+)\]/);
            if (tagMatch) {
              tag = tagMatch[0];
              receivedMessage = receivedMessage.slice(tag.length).trimStart();
            }
            const end = replySentenceEnd(receivedMessage) || (done ? receivedMessage.length : 0);
            if (!end) break;

            await publishSentence(receivedMessage.slice(0, end));
            receivedMessage = receivedMessage.slice(end);
          }
          if (done) break;
        }
      } catch (e) {
        setChatProcessing(false);
        console.error(e);
      } finally {
        reader.releaseLock();
      }

      // 音声を1回答分まとめて作り、文と文の間で再生が途切れないようにする。
      const spokenReply = replyForSpeech(sentences.join(" "));
      if (/[\p{L}\p{N}]/u.test(spokenReply)) {
        const [talk] = textsToScreenplay([`${firstSpeechTag} ${spokenReply}`], koeiroParam);
        void handleSpeakAi(talk, elevenLabsKey, elevenLabsParam);
      }

      // アシスタントの返答をログに追加
      const messageLogAssistant: Message[] = [
        ...messageLog,
        { role: "assistant", content: aiTextLog },
      ];

      setChatLog(messageLogAssistant);
      setChatProcessing(false);
    },
    [systemPrompt, chatLog, handleSpeakAi, openAiKey, elevenLabsKey, elevenLabsParam, koeiroParam, openRouterKey]
  );

  const handleTokensUpdate = useCallback((tokens: any) => {
    setRestreamTokens(tokens);
  }, []);

  // Set up global websocket handler
  useEffect(() => {
    websocketService.setLLMCallback(async (message: string): Promise<LLMCallbackResult> => {
      try {
        if (startState !== "ready" || isAISpeaking || isPlayingAudio || chatProcessing) {
          console.log('Skipping message processing - system busy');
          return {
            processed: false,
            error: 'System is busy processing previous message'
          };
        }
        
        await handleSendChat(message);
        return {
          processed: true
        };
      } catch (error) {
        console.error('Error processing message:', error);
        return {
          processed: false,
          error: error instanceof Error ? error.message : 'Unknown error occurred'
        };
      }
    });
  }, [handleSendChat, chatProcessing, isPlayingAudio, isAISpeaking, startState]);

  const handleOpenRouterKeyChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newKey = event.target.value;
    setOpenRouterKey(newKey);
    localStorage.setItem('openRouterKey', newKey);
  };

  const badge = (startScreen ?? defaultStartScreen).badge;
  const nameBadge = badge.mode === "hidden" ? null : <NavichanNameBadge badge={badge} />;

  return (
    <div className={`${m_plus_2.variable} ${montserrat.variable}`}>
      <Meta />
      <Introduction
        openAiKey={openAiKey}
        onChangeAiKey={setOpenAiKey}
        elevenLabsKey={elevenLabsKey}
        onChangeElevenLabsKey={setElevenLabsKey}
      />
      <VrmViewer canvasRef={canvasRef} />
      {startState !== "ready" ? (
        <section className={startStyles.start} aria-label="接客開始">
          {startState === "error" ? (
            <div className={startStyles.status}>
              <p role="alert">3Dキャラクターを表示できませんでした。</p>
              <button type="button" onClick={() => void startReception()}>もう一度試す</button>
              <button type="button" onClick={() => {
                setTextOnly(true);
                setStartState("ready");
              }}>文字で接客をはじめる</button>
            </div>
          ) : startState === "loading" || !startScreen || avatarUrl === undefined ? (
            <p role="status" className={startStyles.status}>
              {startState === "loading" ? "3Dキャラクターを読み込み中…" : "接客画面を読み込み中…"}
            </p>
          ) : (
            <button type="button" className={startStyles.startButton}
              aria-label={startScreen.label} onClick={() => void startReception()}>
              <NavichanStartCard settings={startScreen} allowVoice={Boolean(avatarUrl)} />
            </button>
          )}
        </section>
      ) : (
        <div ref={chatRef} tabIndex={-1} role="region" aria-label="ナビちゃんとの会話">
          <MessageInputContainer
            allowVoice={!textOnly}
            isChatProcessing={chatProcessing}
            onChatProcessStart={handleSendChat}
            aboveInput={!showChatLog && (
              <div className={badgeStyles.tray}>
                {assistantMessage ? (
                  <AssistantText message={assistantMessage} heading={nameBadge} sources={assistantSources} />
                ) : nameBadge}
              </div>
            )}
          />
        </div>
      )}
      <Menu
        started={startState === "ready"}
        hasAvatar={Boolean(avatarUrl) && !textOnly}
        openAiKey={openAiKey}
        elevenLabsKey={elevenLabsKey}
        openRouterKey={openRouterKey}
        systemPrompt={systemPrompt}
        chatLog={chatLog}
        elevenLabsParam={elevenLabsParam}
        koeiroParam={koeiroParam}
        showChatLog={showChatLog}
        onShowChatLogChange={setShowChatLog}
        onChangeAiKey={setOpenAiKey}
        onChangeElevenLabsKey={setElevenLabsKey}
        onChangeSystemPrompt={setSystemPrompt}
        onChangeChatLog={handleChangeChatLog}
        onChangeElevenLabsParam={setElevenLabsParam}
        onChangeKoeiromapParam={setKoeiroParam}
        handleClickResetChatLog={() => setChatLog([])}
        handleClickResetSystemPrompt={() => setSystemPrompt(SYSTEM_PROMPT)}
        backgroundImage={backgroundImage}
        onChangeBackgroundImage={setBackgroundImage}
        onTokensUpdate={handleTokensUpdate}
        onChatMessage={handleSendChat}
        onChangeOpenRouterKey={handleOpenRouterKeyChange}
      />
      <GitHubLink />
    </div>
  );
}
