FROM node:20-alpine
WORKDIR /app
COPY index.html server.js ./
EXPOSE 10000
CMD ["node", "server.js", "--demo"]
