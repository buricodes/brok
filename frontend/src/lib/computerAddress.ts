const OWN_COMPUTER = /^(http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\/|\/brok\/)/i;

export const computerAddress = (address = '') => (OWN_COMPUTER.test(address) ? address : '');
