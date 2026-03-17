import React, { useMemo, useState } from "react";

const services = [
  {
    id: "client",
    name: "Клиентское приложение",
    type: "Frontend",
    description:
      "Точка входа для клиента: отправка сообщений, файлов, цитирования и получение статусов.",
    responsibilities: [
      "Отправка сообщений в чат",
      "Отображение статусов",
      "Инициирование цитирования",
      "Работа с вложениями",
    ],
    inputs: ["UI-действия клиента", "push / обновления чата"],
    outputs: ["Сообщения", "Файлы", "Команды цитирования"],
    risks: ["Некорректное отображение статусов", "Проблемы с UX при цитировании"],
  },
  {
    id: "proxy",
    name: "Proxy Adapter",
    type: "Backend",
    description:
      "Центральный слой трансформации и маршрутизации сообщений между Aimychat, COMOD и смежными системами.",
    responsibilities: [
      "Преобразование payload",
      "Сопоставление requestId / UUID / messageId",
      "Нормализация структур reply / quote",
      "Маршрутизация сообщений",
    ],
    inputs: ["Сообщения от клиента", "Сообщения от Aimychat", "События статусов"],
    outputs: ["Формат COMOD", "Формат Aimychat", "Служебные события"],
    risks: ["Потеря связи идентификаторов", "Ошибки маппинга payload", "Расхождение статусов"],
  },
  {
    id: "comod",
    name: "COMOD",
    type: "Integration",
    description:
      "Интеграционный контур для обмена сообщениями и связанными сущностями со стороны внутренних банковских систем.",
    responsibilities: [
      "Прием и передача сообщений",
      "Интеграция с внутренними каналами",
      "Передача событий доставки",
    ],
    inputs: ["Сообщения из Proxy", "Команды обновления"],
    outputs: ["Сообщения в Aimychat / смежные системы", "Статусы"],
    risks: ["Ошибки контракта", "Задержки доставки", "Сбой синхронных ручек"],
  },
  {
    id: "aimychat",
    name: "Aimychat",
    type: "Chat Core",
    description:
      "Чат-ядро, где живут диалоги, сообщения операторов, reply-структуры и статусы сообщений.",
    responsibilities: [
      "Хранение чатов и сообщений",
      "Обработка reply / quoted messages",
      "Выдача событий по сообщениям",
      "Работа с операторами",
    ],
    inputs: ["Сообщения от Proxy / COMOD", "Действия операторов"],
    outputs: ["Исходящие reply-события", "Статусы и сообщения"],
    risks: ["Несовпадение chatId", "Проблемы в reply-поле", "Ошибки назначения оператора"],
  },
  {
    id: "am-ai",
    name: "AM / AI",
    type: "External",
    description:
      "Смежные контуры, которые поставляют бизнес-данные, сценарии взаимодействия и клиентские потоки.",
    responsibilities: [
      "Передача бизнес-событий",
      "Инициирование клиентских сценариев",
      "Поставка контекста по сообщениям",
    ],
    inputs: ["Внутренние данные и события"],
    outputs: ["Команды / данные для COMOD и Proxy"],
    risks: ["Неполные данные", "Несогласованность требований", "Логические расхождения BRD/FSD"],
  },
  {
    id: "storage",
    name: "БД / Хранилища",
    type: "Data",
    description:
      "Хранилища чатов, связок идентификаторов, технических таблиц, логов и аудита сообщений.",
    responsibilities: [
      "Хранение chatId / requestId / UUID",
      "Логирование событий",
      "Аудит интеграционных операций",
    ],
    inputs: ["Логи", "Сообщения", "Связки идентификаторов"],
    outputs: ["Данные для анализа и расследования"],
    risks: ["Гонки записи", "Неполные связи", "Разъезд данных между системами"],
  },
  {
    id: "security",
    name: "Контур безопасности",
    type: "Security",
    description:
      "Проверка вложений, маскирование чувствительных данных и контроль прохождения сообщений через защитные правила.",
    responsibilities: [
      "Маскирование ПДн",
      "Проверка файлов",
      "Контроль защитных правил",
    ],
    inputs: ["Файлы", "Текст сообщений"],
    outputs: ["Разрешение / блокировка / маскирование"],
    risks: ["Ложные срабатывания", "Пропуск чувствительных данных"],
  },
];

const connections = [
  { from: "client", to: "proxy", label: "Сообщения / файлы / reply", protocol: "API" },
  { from: "proxy", to: "comod", label: "Трансформированный payload", protocol: "REST / internal" },
  { from: "comod", to: "aimychat", label: "Сообщения и статусы", protocol: "integration" },
  { from: "aimychat", to: "proxy", label: "reply / статусы / события", protocol: "webhook / event" },
  { from: "am-ai", to: "comod", label: "Бизнес-команды", protocol: "service API" },
  { from: "proxy", to: "storage", label: "Логи / id-linking", protocol: "db" },
  { from: "client", to: "security", label: "Файлы / текст", protocol: "check" },
  { from: "security", to: "proxy", label: "Результат проверки", protocol: "event" },
];

const schemeHotspots = [
  {
    id: "comod",
    label: "COMOD",
    top: "28.9%",
    left: "60.5%",
    serviceRef: "comod",
    shortDescription:
      "Интеграционный контур обмена сообщениями и статусами между внутренними системами и Aimychat.",
    docs: [
      { title: "Компоненты Альфа-чат", url: "#pdf-components" }
    ],
  },
  {
    id: "proxy1",
    label: "aimy-chat-api / proxy1",
    top: "54%",
    left: "55.5%",
    serviceRef: "proxy",
    shortDescription:
      "Проксирует сообщения между COMOD и Aimychat, создает личные чаты и маршрутизирует групповые сообщения на proxy-v2.",
    docs: [
      { title: "API proxy-1", url: "https://git.moscow.alfaintra.net/projects/CBJ/repos/aimy-chat-api/browse" },
      { title: "FSD ЛПР-чат", url: "#pdf-proxy1-fsd" }
    ],
  },
  {
    id: "proxy2",
    label: "aimy-group-chat-api / proxy2",
    top: "46.5%",
    left: "63.8%",
    serviceRef: "proxy",
    shortDescription:
      "Отвечает за групповые чаты: создание, редактирование, системные сообщения и обмен сообщениями в канале LPR_CHAT.",
    docs: [
      { title: "API proxy-2", url: "https://git.moscow.alfaintra.net/projects/CBJ/repos/aimy-group-chat-api/browse" },
      { title: "FSD Групповые чаты", url: "#pdf-proxy2-fsd" }
    ],
  },
  {
    id: "aimychatbe",
    label: "AimyChat BE",
    top: "70.5%",
    left: "47.8%",
    serviceRef: "aimychat",
    shortDescription:
      "Основной backend менеджерского контура: сообщения, автоответы, создание и изменение чатов, файлы и статусы прочитанности.",
    docs: [
      { title: "Функционал продукта Aimychat", url: "#pdf-aimychat-be" }
    ],
  },
  {
    id: "aimychatfe",
    label: "AimyChat FE",
    top: "78.2%",
    left: "49.4%",
    serviceRef: "aimychat",
    shortDescription:
      "Frontend для менеджеров в SFA и Apeople: UI для работы с чатами, сообщениями, автоответами и портфелем.",
    docs: [
      { title: "Функционал продукта Aimychat", url: "#pdf-aimychat-fe" }
    ],
  },
  {
    id: "personal-chat-api",
    label: "personal-chat-api",
    top: "67%",
    left: "61.2%",
    serviceRef: "am-ai",
    shortDescription:
      "Обрабатывает портфели менеджеров и по расписанию создает, перезакрепляет и архивирует личные чаты.",
    docs: [
      { title: "FSD Персональные чаты", url: "https://git.moscow.alfaintra.net/projects/CBJ/repos/aimy-personal-chat-api/browse" }
    ],
  },
  {
    id: "commercial-offers-api",
    label: "commercial-offers-api",
    top: "77.2%",
    left: "61%",
    serviceRef: "am-ai",
    shortDescription:
      "Сервис рассылки коммерческих предложений и массовых рассылок: синхронно для КП и асинхронно для массовых отправок.",
    docs: [
      { title: "Сервис коммерческих предложений", url: "https://git.moscow.alfaintra.net/projects/CBJ/repos/commercial-offer-api/browse" }
    ],
  },
  {
    id: "mdm-data-receiver",
    label: "mdm-data-receiver",
    top: "70%",
    left: "76.3%",
    serviceRef: "storage",
    shortDescription:
      "Вычитывает данные о клиентах и закреплениях из Kafka от MDM и сохраняет их в БД.",
    docs: [
      { title: "FSD Сервис вычитки данных MDM", url: "https://git.moscow.alfaintra.net/projects/CBJ/repos/mdm-data-receiver/browse" }
    ],
  },
  {
    id: "mdm",
    label: "MDM",
    top: "60.8%",
    left: "95.2%",
    serviceRef: "storage",
    shortDescription:
      "Источник клиентских данных и закреплений, которые передаются в чатовый контур через Kafka и служебные интеграции.",
    docs: [
      { title: "Компоненты Альфа-чат", url: "#pdf-mdm" }
    ],
  },
  {
    id: "uws",
    label: "UWS",
    top: "82.7%",
    left: "94.2%",
    serviceRef: "security",
    shortDescription:
      "Внешний контур для получения данных менеджеров и отправки уведомлений в смежные клиентские каналы.",
    docs: [
      { title: "operator-data-service / push integration", url: "#pdf-uws" }
    ],
  },
  {
    id: "alfa-capture",
    label: "Alfa Capture",
    top: "71.5%",
    left: "95%",
    serviceRef: "security",
    shortDescription:
      "Контур файлового хранения и проверки: используется для обмена файлами и обработки файловых операций.",
    docs: [
      { title: "Сервис работы с файлами", url: "https://git.moscow.alfaintra.net/projects/CBJ/repos/aimy-file-processing-api/browse" }
    ],
  },
];

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f5f7fb",
    color: "#111827",
    fontFamily: "Arial, sans-serif",
    padding: "24px",
  },
  container: {
    maxWidth: "1380px",
    margin: "0 auto",
  },
  hero: {
    display: "grid",
    gridTemplateColumns: "2fr 1fr",
    gap: "16px",
    marginBottom: "24px",
  },
  card: {
    background: "#ffffff",
    borderRadius: "20px",
    padding: "24px",
    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
    border: "1px solid #e5e7eb",
  },
  title: {
    margin: "0 0 8px 0",
    fontSize: "32px",
    fontWeight: 700,
  },
  subtitle: {
    margin: 0,
    color: "#4b5563",
    lineHeight: 1.6,
  },
  badge: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: "999px",
    background: "#eef2ff",
    color: "#3730a3",
    fontSize: "12px",
    fontWeight: 600,
    marginBottom: "12px",
  },
  searchRow: {
    display: "flex",
    gap: "12px",
    alignItems: "center",
    marginTop: "16px",
    flexWrap: "wrap",
  },
  input: {
    flex: 1,
    minWidth: "240px",
    padding: "12px 14px",
    borderRadius: "12px",
    border: "1px solid #d1d5db",
    fontSize: "14px",
  },
  button: {
    padding: "12px 16px",
    borderRadius: "12px",
    border: "none",
    background: "#111827",
    color: "#ffffff",
    cursor: "pointer",
    fontWeight: 600,
  },
  secondaryButton: {
    padding: "12px 16px",
    borderRadius: "12px",
    border: "1px solid #d1d5db",
    background: "#ffffff",
    color: "#111827",
    cursor: "pointer",
    fontWeight: 600,
  },
  tabs: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "18px",
  },
  tab: {
    padding: "10px 14px",
    borderRadius: "999px",
    border: "1px solid #d1d5db",
    background: "#ffffff",
    color: "#111827",
    cursor: "pointer",
    fontWeight: 600,
  },
  activeTab: {
    background: "#111827",
    color: "#ffffff",
    border: "1px solid #111827",
  },
  main: {
    display: "grid",
    gridTemplateColumns: "1.4fr 1fr",
    gap: "24px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: "16px",
  },
  serviceCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "18px",
    padding: "18px",
    cursor: "pointer",
    transition: "0.2s ease",
  },
  activeServiceCard: {
    background: "#111827",
    color: "#ffffff",
    border: "1px solid #111827",
  },
  smallText: {
    fontSize: "13px",
    color: "#6b7280",
    marginBottom: "6px",
  },
  smallTextWhite: {
    fontSize: "13px",
    color: "#d1d5db",
    marginBottom: "6px",
  },
  serviceName: {
    fontSize: "18px",
    fontWeight: 700,
    marginBottom: "10px",
  },
  description: {
    lineHeight: 1.6,
    fontSize: "14px",
  },
  sectionTitle: {
    margin: "0 0 14px 0",
    fontSize: "22px",
    fontWeight: 700,
  },
  blockTitle: {
    fontSize: "15px",
    fontWeight: 700,
    margin: "20px 0 10px 0",
  },
  tagWrap: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
  },
  tag: {
    padding: "8px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    background: "#f3f4f6",
    border: "1px solid #e5e7eb",
  },
  flowCard: {
    border: "1px solid #e5e7eb",
    background: "#f9fafb",
    borderRadius: "16px",
    padding: "14px",
    marginBottom: "12px",
  },
  flowTitle: {
    fontWeight: 700,
    marginBottom: "6px",
  },
  schemeToolbar: {
    display: "flex",
    gap: "12px",
    alignItems: "center",
    flexWrap: "wrap",
    marginBottom: "16px",
  },
  schemeFrame: {
    overflow: "auto",
    border: "1px solid #e5e7eb",
    borderRadius: "18px",
    background: "#f8fafc",
    padding: "16px",
    maxHeight: "75vh",
  },
  schemeImage: (zoom) => ({
    width: `${zoom}%`,
    minWidth: "900px",
    display: "block",
    margin: "0 auto",
    borderRadius: "12px",
    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
  }),
  hint: {
    color: "#6b7280",
    fontSize: "14px",
    lineHeight: 1.6,
  },
};

function TagList({ items }) {
  return (
    <div style={styles.tagWrap}>
      {items.map((item) => (
        <span key={item} style={styles.tag}>
          {item}
        </span>
      ))}
    </div>
  );
}

function ServiceMapView({ selected, setSelected, query, setQuery, filteredServices }) {
  const selectedConnections = connections.filter(
    (c) => c.from === selected.id || c.to === selected.id
  );

  return (
    <>
      <div style={styles.hero}>
        <div style={styles.card}>
          <div style={styles.badge}>Архитектурная карта</div>
          <h1 style={styles.title}>Структура сервиса и интеграционных потоков</h1>
          <p style={styles.subtitle}>
            Интерактивная карта для визуализации ролей систем, направлений обмена,
            точек трансформации данных и потенциальных зон риска.
          </p>

          <div style={styles.searchRow}>
            <input
              style={styles.input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по сервисам, ролям, рискам..."
            />
            <button
              style={styles.button}
              onClick={() => {
                setQuery("");
                setSelected(services[1]);
              }}
            >
              Сбросить
            </button>
          </div>
        </div>

        <div style={styles.card}>
          <div style={styles.badge}>Фокус карты</div>
          <div style={{ fontSize: "24px", fontWeight: 700, marginBottom: "10px" }}>
            {selected.name}
          </div>
          <p style={styles.subtitle}>{selected.description}</p>

          <div style={{ marginTop: "16px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <span style={styles.tag}>Связей: {selectedConnections.length}</span>
            <span style={styles.tag}>Тип: {selected.type}</span>
            <span style={styles.tag}>Рисков: {selected.risks.length}</span>
          </div>
        </div>
      </div>

      <div style={styles.main}>
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Карта сервисов</h2>
          <div style={styles.grid}>
            {filteredServices.map((service) => {
              const active = selected.id === service.id;
              return (
                <div
                  key={service.id}
                  style={{
                    ...styles.serviceCard,
                    ...(active ? styles.activeServiceCard : {}),
                  }}
                  onClick={() => setSelected(service)}
                >
                  <div style={active ? styles.smallTextWhite : styles.smallText}>
                    {service.type} · {service.id}
                  </div>
                  <div style={styles.serviceName}>{service.name}</div>
                  <div
                    style={{
                      ...styles.description,
                      color: active ? "#e5e7eb" : "#4b5563",
                    }}
                  >
                    {service.description}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <div style={{ ...styles.card, marginBottom: "24px" }}>
            <h2 style={styles.sectionTitle}>Детали сервиса</h2>

            <div style={styles.blockTitle}>Описание</div>
            <p style={styles.subtitle}>{selected.description}</p>

            <div style={styles.blockTitle}>Ответственность</div>
            <TagList items={selected.responsibilities} />

            <div style={styles.blockTitle}>Входящие данные</div>
            <TagList items={selected.inputs} />

            <div style={styles.blockTitle}>Исходящие данные</div>
            <TagList items={selected.outputs} />

            <div style={styles.blockTitle}>Риски</div>
            <TagList items={selected.risks} />
          </div>

          <div style={styles.card}>
            <h2 style={styles.sectionTitle}>Связанные потоки</h2>
            {selectedConnections.map((connection, index) => {
              const from = services.find((s) => s.id === connection.from);
              const to = services.find((s) => s.id === connection.to);

              return (
                <div key={`${connection.from}-${connection.to}-${index}`} style={styles.flowCard}>
                  <div style={styles.flowTitle}>
                    {from?.name} → {to?.name}
                  </div>
                  <div style={{ color: "#4b5563", marginBottom: "8px", lineHeight: 1.5 }}>
                    {connection.label}
                  </div>
                  <span style={styles.tag}>{connection.protocol}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

function SchemeView() {
  const [zoom, setZoom] = useState(100);
  const [activeHotspotId, setActiveHotspotId] = useState("proxy1");

  const activeHotspot =
    schemeHotspots.find((item) => item.id === activeHotspotId) || schemeHotspots[0];
  const linkedService = services.find((item) => item.id === activeHotspot.serviceRef);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.45fr 0.75fr", gap: "24px" }}>
      <div style={styles.card}>
        <div style={styles.badge}>Оригинальная схема</div>
        <h2 style={styles.sectionTitle}>Общая архитектурная схема сервиса</h2>
        <p style={{ ...styles.subtitle, marginBottom: "16px" }}>
          На схеме добавлены интерактивные точки. Нажми на сервис, чтобы увидеть краткое описание
          и ссылки на связанную документацию.
        </p>

        <div style={styles.schemeToolbar}>
          <button
            style={styles.secondaryButton}
            onClick={() => setZoom((prev) => Math.max(50, prev - 10))}
          >
            − Уменьшить
          </button>
          <button
            style={styles.secondaryButton}
            onClick={() => setZoom((prev) => Math.min(220, prev + 10))}
          >
            + Увеличить
          </button>
          <button style={styles.button} onClick={() => setZoom(100)}>
            Сбросить масштаб
          </button>
          <span style={styles.tag}>Масштаб: {zoom}%</span>
        </div>

        <div style={styles.schemeFrame}>
          <div style={{ position: "relative", width: `${zoom}%`, minWidth: "900px", margin: "0 auto" }}>
            <img
              src={process.env.PUBLIC_URL + "/architecture-scheme.png"}
              alt="Архитектурная схема сервиса"
              style={{
                width: "100%",
                display: "block",
                borderRadius: "12px",
                boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
              }}
              onError={(e) => {
                e.currentTarget.style.display = "none";
                const next = e.currentTarget.nextSibling;
                if (next) next.style.display = "block";
              }}
            />

            {schemeHotspots.map((spot) => {
  const isActive = spot.id === activeHotspotId;

  return (
    <div
      key={spot.id}
      style={{
        position: "absolute",
        top: spot.top,
        left: spot.left,
        transform: "translate(-50%, -50%)",
        display: "flex",
        alignItems: "center",
        gap: "6px",
      }}
    >
      <button
        onClick={() => setActiveHotspotId(spot.id)}
        title={spot.label}
        style={{
          width: isActive ? "18px" : "14px",
          height: isActive ? "18px" : "14px",
          borderRadius: "50%",
          border: "2px solid white",
          background: isActive ? "#ef4444" : "#2563eb",
          cursor: "pointer",
          boxShadow: isActive
            ? "0 0 0 4px rgba(239, 68, 68, 0.25)"
            : "0 4px 12px rgba(0,0,0,0.2)",
        }}
      />

      {isActive && (
        <div
          style={{
            background: "#111827",
            color: "#fff",
            padding: "6px 10px",
            borderRadius: "8px",
            fontSize: "12px",
            whiteSpace: "nowrap",
          }}
        >
          {spot.label}
        </div>
      )}
    </div>
  );
})}

            <div style={{ display: "none", padding: "24px" }}>
              <div style={styles.blockTitle}>Схема пока не найдена</div>
              <p style={styles.hint}>
                Положи файл схемы в папку public под именем <b>architecture-scheme.png</b>, после чего
                закоммить изменения и отправь их в GitHub. Тогда изображение автоматически появится на
                этой вкладке.
              </p>
              <p style={styles.hint}>
                Путь в проекте должен быть таким: <b>service-map/public/architecture-scheme.png</b>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div style={styles.card}>
        <div style={styles.badge}>Описание сервиса</div>
        <p style={{ ...styles.hint, marginTop: "0", marginBottom: "12px" }}>
          Нажми на цветную точку на схеме — справа откроется краткое описание выбранного сервиса.
        </p>
        <h2 style={styles.sectionTitle}>{activeHotspot.label}</h2>
        <p style={{ ...styles.subtitle, marginBottom: "16px" }}>{activeHotspot.shortDescription}</p>

        {linkedService ? (
          <>
            <div style={styles.blockTitle}>Связанный слой карты</div>
            <span style={styles.tag}>{linkedService.name}</span>

            <div style={styles.blockTitle}>Ключевые функции</div>
            <TagList items={linkedService.responsibilities} />

            <div style={styles.blockTitle}>Основные риски</div>
            <TagList items={linkedService.risks} />
          </>
        ) : null}

        <div style={styles.blockTitle}>Документация</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {activeHotspot.docs.map((doc) => (
            <a
              key={doc.title + doc.url}
              href={doc.url}
              target="_blank"
              rel="noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "12px 14px",
                borderRadius: "12px",
                border: "1px solid #d1d5db",
                textDecoration: "none",
                color: "#111827",
                fontWeight: 600,
                background: "#ffffff",
              }}
            >
              {doc.title}
            </a>
          ))}
        </div>

        <div style={styles.blockTitle}>Все интерактивные точки</div>
        <div style={styles.tagWrap}>
          {schemeHotspots.map((spot) => (
            <button
              key={spot.id}
              onClick={() => setActiveHotspotId(spot.id)}
              style={{
                ...styles.tag,
                cursor: "pointer",
                background: spot.id === activeHotspotId ? "#111827" : "#f3f4f6",
                color: spot.id === activeHotspotId ? "#ffffff" : "#111827",
              }}
            >
              {spot.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [selected, setSelected] = useState(services[1]);
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState("map");

  const filteredServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return services;

    return services.filter((service) => {
      const haystack = [
        service.name,
        service.type,
        service.description,
        ...service.responsibilities,
        ...service.inputs,
        ...service.outputs,
        ...service.risks,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [query]);

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={{ marginBottom: "16px" }}>
          <div style={styles.badge}>Service Map</div>
          <div style={styles.tabs}>
            <button
              style={{ ...styles.tab, ...(activeTab === "map" ? styles.activeTab : {}) }}
              onClick={() => setActiveTab("map")}
            >
              Карта сервисов
            </button>
            <button
              style={{ ...styles.tab, ...(activeTab === "scheme" ? styles.activeTab : {}) }}
              onClick={() => setActiveTab("scheme")}
            >
              Оригинальная схема
            </button>
          </div>
        </div>

        {activeTab === "map" ? (
          <ServiceMapView
            selected={selected}
            setSelected={setSelected}
            query={query}
            setQuery={setQuery}
            filteredServices={filteredServices}
          />
        ) : (
          <SchemeView />
        )}
      </div>
    </div>
  );
}
