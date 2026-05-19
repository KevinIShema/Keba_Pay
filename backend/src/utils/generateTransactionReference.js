const generateTransactionReference = () => {
  const timestampPart = Date.now().toString().slice(-6);
  const randomPart = Math.floor(100000 + Math.random() * 900000);

  return `${timestampPart}${randomPart}`;
};

module.exports = generateTransactionReference;