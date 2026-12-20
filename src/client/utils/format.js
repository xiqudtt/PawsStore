export const formatPrice = (value) => `${Number(value || 0).toFixed(2).replace('.', ',')} $`;
