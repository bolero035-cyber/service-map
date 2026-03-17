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

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f5f7fb",
    color: "#111827",
    fontFamily: "Arial, sans-serif",
    padding: "24px",
  },
  container: {
    maxWidth: "1300px",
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

export default function App() {
  const [selected, setSelected] = useState(services[1]);
  const [query, setQuery] = useState("");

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

  const selectedConnections = connections.filter(
    (c) => c.from === selected.id || c.to === selected.id
  );

  return (
    <div style={styles.page}>
      <div style={styles.container}>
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
      </div>
    </div>
  );
}