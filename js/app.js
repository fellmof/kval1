import { api } from './api.js';

var UI = {
    showAlert: function(element, message, type) {
        if (!element) return;
        element.textContent = message;
        element.className = 'alert alert-' + type;
        element.classList.remove('hidden');
        if (type === 'success') {
            setTimeout(function() {
                element.classList.add('hidden');
            }, 3000);
        }
    },

    escapeHtml: function(text) {
        if (!text) return '';
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

var currentPage = 0;
var selectedBlogId = null;
var LIMIT = 1;
var isLoading = false;

function initDashboard() {
    var userInfo = document.getElementById('userInfo');
    var logoutBtn = document.getElementById('logoutBtn');
    var blogsList = document.getElementById('blogsList');
    var addBlogForm = document.getElementById('addBlogForm');
    var messagesSection = document.getElementById('messagesSection');
    var closeMessages = document.getElementById('closeMessages');
    var addMessageForm = document.getElementById('addMessageForm');
    var prevPage = document.getElementById('prevPage');
    var nextPage = document.getElementById('nextPage');
    var pageInfo = document.getElementById('pageInfo');

    if (!blogsList) return;

    if (!api.getAccessToken()) {
        window.location.href = 'login.html';
        return;
    }

    var username = localStorage.getItem('username') || 'Пользователь';
    if (userInfo) userInfo.textContent = username;

    if (logoutBtn) {
        logoutBtn.addEventListener('click', function() {
            api.clearAuth();
            window.location.href = 'login.html';
        });
    }

    function loadBlogs() {
        if (isLoading) return;
        isLoading = true;

        if (!blogsList) {
            isLoading = false;
            return;
        }
        blogsList.innerHTML = '<p class="text-center">Загрузка...</p>';

        api.getBlogs(currentPage, LIMIT).then(function(result) {
            isLoading = false;

            if (result.ok && result.data && result.data.blogs) {
                var blogs = result.data.blogs;

                if (blogs.length === 0) {
                    blogsList.innerHTML = '<p class="text-center">Блогов нет</p>';
                } else {
                    var html = '';
                    for (var i = 0; i < blogs.length; i++) {
                        var blog = blogs[i];
                        html += '<div class="blog-item" data-blog-id="' + blog.id + '">';
                        html += '<div class="blog-title">' + UI.escapeHtml(blog.title) + '</div>';
                        html += '<p class="blog-text">' + UI.escapeHtml(blog.text) + '</p>';
                        html += '<div class="blog-actions">';
                        html += '<button class="btn btn-secondary" type="button" onclick="viewMessages(' + blog.id + ')">Комментарии</button>';
                        html += '</div></div>';
                    }
                    blogsList.innerHTML = html;
                }

                if (pageInfo) pageInfo.textContent = 'Стр. ' + (currentPage + 1);
                if (prevPage) prevPage.disabled = currentPage === 0;
                if (nextPage) nextPage.disabled = blogs.length < LIMIT;
            } else {
                blogsList.innerHTML = '<p class="text-center" style="color:var(--error)">Ошибка загрузки</p>';
            }
        }).catch(function(error) {
            isLoading = false;
            console.error('loadBlogs error:', error);
            blogsList.innerHTML = '<p class="text-center" style="color:var(--error)">Ошибка сети</p>';
        });
    }

    if (addBlogForm) {
        addBlogForm.addEventListener('submit', function(e) {
            e.preventDefault();

            if (isLoading) return;

            var title = document.getElementById('blogTitle').value.trim();
            var text = document.getElementById('blogText').value.trim();
            var alert = document.getElementById('blogAlert');

            api.addBlog(title, text).then(function(result) {
                if (result.ok && result.data.message === 'ok') {
                    UI.showAlert(alert, 'Блог опубликован!', 'success');
                    addBlogForm.reset();
                    currentPage = 0;
                    loadBlogs();
                } else {
                    UI.showAlert(alert, result.data.message || 'Ошибка', 'error');
                }
            }).catch(function(error) {
                UI.showAlert(alert, 'Ошибка сети', 'error');
            });
        });
    }

    window.viewMessages = function(blogId) {
        selectedBlogId = blogId;
        if (messagesSection) messagesSection.classList.remove('hidden');

        var messagesList = document.getElementById('messagesList');
        if (!messagesList) return;
        messagesList.innerHTML = '<p>Загрузка...</p>';

        var blogElement = document.querySelector('[data-blog-id="' + blogId + '"]');
        if (blogElement) {
            var title = blogElement.querySelector('.blog-title');
            var text = blogElement.querySelector('.blog-text');
            if (title) document.getElementById('selectedBlogTitle').textContent = title.textContent;
            if (text) document.getElementById('selectedBlogText').textContent = text.textContent;
        }

        api.getMessages(blogId, 0, 20).then(function(result) {
            if (result.ok && result.data && result.data.messages) {
                var msgs = result.data.messages;
                if (msgs.length === 0) {
                    messagesList.innerHTML = '<p class="text-center">Комментариев нет</p>';
                } else {
                    var html = '';
                    for (var i = 0; i < msgs.length; i++) {
                        var msg = msgs[i];
                        html += '<div class="message-item">';
                        html += '<strong style="color:var(--primary-dark)">' + UI.escapeHtml(msg.user_name || 'Аноним') + '</strong>';
                        html += '<p>' + UI.escapeHtml(msg.text) + '</p></div>';
                    }
                    messagesList.innerHTML = html;
                }
            } else {
                messagesList.innerHTML = '<p style="color:var(--error)">Ошибка</p>';
            }
        }).catch(function(error) {
            messagesList.innerHTML = '<p style="color:var(--error)">Ошибка загрузки</p>';
        });

        if (messagesSection) messagesSection.scrollIntoView({ behavior: 'smooth' });
    };

    if (addMessageForm) {
        addMessageForm.addEventListener('submit', function(e) {
            e.preventDefault();
            var text = document.getElementById('messageText').value.trim();
            if (!selectedBlogId) return;

            api.addMessage(selectedBlogId, text).then(function(result) {
                if (result.ok && result.data.message === 'ok') {
                    document.getElementById('messageText').value = '';
                    viewMessages(selectedBlogId);
                }
            });
        });
    }

    if (closeMessages) {
        closeMessages.addEventListener('click', function() {
            if (messagesSection) messagesSection.classList.add('hidden');
            selectedBlogId = null;
        });
    }

    if (prevPage) {
        prevPage.addEventListener('click', function() {
            if (currentPage > 0 && !isLoading) {
                currentPage--;
                loadBlogs();
            }
        });
    }

    if (nextPage) {
        nextPage.addEventListener('click', function() {
            if (!isLoading) {
                currentPage++;
                loadBlogs();
            }
        });
    }

    loadBlogs();
}

function initLogin() {
    var form = document.getElementById('loginForm');
    var alert = document.getElementById('alert');
    if (!form) return;

    if (api.getAccessToken()) {
        window.location.href = 'dashboard.html';
        return;
    }

    form.addEventListener('submit', function(e) {
        e.preventDefault();
        var username = document.getElementById('username').value.trim();
        var password = document.getElementById('password').value;

        api.login(username, password).then(function(result) {
            if (result.ok && result.data.access_token) {
                api.saveTokens(result.data.access_token, result.data.refresh_token);
                if (result.data.user_id) localStorage.setItem('user_id', result.data.user_id);
                localStorage.setItem('username', username);
                UI.showAlert(alert, 'Успешный вход!', 'success');
                setTimeout(function() {
                    window.location.href = 'dashboard.html';
                }, 1000);
            } else {
                UI.showAlert(alert, result.data.message || 'Ошибка авторизации', 'error');
            }
        }).catch(function(error) {
            UI.showAlert(alert, 'Ошибка сети', 'error');
        });
    });
}

function initRegister() {
    var form = document.getElementById('registerForm');
    var alert = document.getElementById('alert');
    if (!form) return;

    if (api.getAccessToken()) {
        window.location.href = 'dashboard.html';
        return;
    }

    form.addEventListener('submit', function(e) {
        e.preventDefault();
        var username = document.getElementById('username').value.trim();
        var password = document.getElementById('password').value;
        var confirm = document.getElementById('passwordConfirm').value;

        if (password !== confirm) {
            UI.showAlert(alert, 'Пароли не совпадают', 'error');
            return;
        }

        api.register(username, password).then(function(result) {
            if (result.ok) {
                UI.showAlert(alert, 'Регистрация успешна! Перенаправление...', 'success');
                setTimeout(function() {
                    window.location.href = 'login.html';
                }, 1500);
            } else {
                UI.showAlert(alert, result.data.message || 'Ошибка регистрации', 'error');
            }
        }).catch(function(error) {
            UI.showAlert(alert, 'Ошибка сети', 'error');
        });
    });
}

document.addEventListener('DOMContentLoaded', function() {
    var path = window.location.pathname;
    if (path.indexOf('register.html') !== -1) {
        initRegister();
    } else if (path.indexOf('login.html') !== -1) {
        initLogin();
    } else if (path.indexOf('dashboard.html') !== -1) {
        initDashboard();
    }
});