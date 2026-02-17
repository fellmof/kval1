const API_BASE = 'http://127.0.0.1:5000';

export const api = {
    getAccessToken: function() {
        return localStorage.getItem('access_token');
    },

    getRefreshToken: function() {
        return localStorage.getItem('refresh_token');
    },

    saveTokens: function(access, refresh) {
        localStorage.setItem('access_token', access);
        localStorage.setItem('refresh_token', refresh);
    },

    clearAuth: function() {
        localStorage.clear();
    },

    request: function(endpoint, body) {
        var self = this;
        var url = API_BASE + endpoint;
        var token = this.getAccessToken();

        if (!body) body = {};

        if (token) {
            body.access_token = token;
        }

        return fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        }).then(function(response) {
            return response.json().then(function(data) {
                if (response.status === 401 && data.msg === 'Token has expired') {
                    return self.refreshToken().then(function(refreshed) {
                        if (refreshed) {
                            body.access_token = self.getAccessToken();
                            return fetch(url, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(body)
                            }).then(function(r) {
                                return r.json().then(function(d) {
                                    return { ok: r.ok, status: r.status, data: d };
                                });
                            });
                        } else {
                            self.clearAuth();
                            window.location.href = 'login.html';
                            throw new Error('Session expired');
                        }
                    });
                }
                return { ok: response.ok, status: response.status, data: data };
            });
        }).catch(function(error) {
            console.error('API Error:', error);
            throw error;
        });
    },

    formDataRequest: function(endpoint, formData) {
        var url = API_BASE + endpoint;
        return fetch(url, {
            method: 'POST',
            body: formData
        }).then(function(response) {
            return response.json().then(function(data) {
                return { ok: response.ok, status: response.status, data: data };
            });
        }).catch(function(error) {
            console.error('API Error:', error);
            throw error;
        });
    },

    refreshToken: function() {
        var self = this;
        var refresh = this.getRefreshToken();
        if (!refresh) return Promise.resolve(false);

        return fetch(API_BASE + '/refresh', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ access_token: refresh })
        }).then(function(response) {
            return response.json().then(function(data) {
                if (response.ok && data.access_token && data.refresh_token) {
                    self.saveTokens(data.access_token, data.refresh_token);
                    return true;
                }
                return false;
            });
        }).catch(function() {
            return false;
        });
    },

    register: function(username, password) {
        var formData = new FormData();
        formData.append('username', username);
        formData.append('password', password);
        return this.formDataRequest('/register', formData);
    },

    login: function(username, password) {
        var formData = new FormData();
        formData.append('username', username);
        formData.append('password', password);
        return this.formDataRequest('/login', formData);
    },

    getBlogs: function(shift, limit) {
        return this.request('/blogs', { shift: shift, limit: limit });
    },

    addBlog: function(title, text) {
        return this.request('/add_blog', { title: title, text: text });
    },

    getMessages: function(blogId, shift, limit) {
        return this.request('/get_messages', { blog_id: blogId, shift: shift, limit: limit });
    },

    addMessage: function(blogId, text) {
        return this.request('/add_message', { blog_id: blogId, text: text });
    }
};