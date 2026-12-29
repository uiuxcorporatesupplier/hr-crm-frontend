export const greeting = (hour: number, name: string) => `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${name.split(' ')[0]}`;
