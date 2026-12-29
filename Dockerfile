FROM nginx:stable-alpine
COPY episode2/ /usr/share/nginx/html/
COPY favico.ico /usr/share/nginx/html/favico.ico
COPY default.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
