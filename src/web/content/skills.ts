// Which lesson explains what a vacancy asks for. Only where the lesson really is about it.
const LESSON_OF: Record<string, number> = {
  SQL: 4, PostgreSQL: 5, MySQL: 5, Oracle: 5, 'SQL Server': 5, MongoDB: 22, DynamoDB: 22, Elasticsearch: 22, ClickHouse: 22, Cassandra: 23, Redis: 2,
  Kafka: 3, RabbitMQ: 3, Flink: 3, MQTT: 16, REST: 20, gRPC: 20, WebSocket: 21, Nginx: 1, Microservices: 24, Kubernetes: 24,
  Prometheus: 25, Grafana: 25, Datadog: 25, Security: 26, 'Distributed systems': 15,
}
/** The lessons for these technologies, each once, in the order of the technologies. */
export function lessonsFor(skills: string[]): { lesson: number; skills: string[] }[] {
  const found = new Map<number, string[]>()
  for (const skill of skills) { const lesson = LESSON_OF[skill]; if (lesson !== undefined) found.set(lesson, [...found.get(lesson) ?? [], skill]) }
  return [...found].map(([lesson, skills]) => ({ lesson, skills }))
}
export const SKILLS_WITH_LESSON = Object.keys(LESSON_OF)
