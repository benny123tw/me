/** Front matter dates carry no time, so they are read and written in UTC. */
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);
