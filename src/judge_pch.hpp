#pragma once

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <deque>
#include <initializer_list>
#include <iostream>
#include <limits>
#include <numeric>
#include <queue>
#include <sstream>
#include <stack>
#include <string>
#include <unordered_set>
#include <unordered_map>
#include <utility>
#include <vector>

using namespace std;

struct Nodo {
    int dato;
    Nodo* izquierdo;
    Nodo* derecho;
};

static inline string ans(const string& v) { return v; }
static inline string ans(const char* v) { return string(v); }
static inline string ans(bool v) { return v ? "true" : "false"; }
static inline string ans(int v) { return to_string(v); }
static inline string ans(long v) { return to_string(v); }
static inline string ans(long long v) { return to_string(v); }
static inline string ans(unsigned int v) { return to_string(v); }
static inline string ans(unsigned long v) { return to_string(v); }
static inline string ans(unsigned long long v) { return to_string(v); }

static inline string ans(const vector<int>& v) {
    string out = "[";
    for (size_t i = 0; i < v.size(); ++i) {
        if (i) out += ",";
        out += to_string(v[i]);
    }
    out += "]";
    return out;
}

// Serializacion determinista de mapas, independiente del orden del hash.
static inline string ans(const unordered_map<int,int>& v) {
    vector<pair<int,int>> entries(v.begin(), v.end());
    sort(entries.begin(), entries.end());
    string out = "{";
    for (const auto& entry : entries) {
        if (out.size() > 1) out += ",";
        out += to_string(entry.first) + ":" + to_string(entry.second);
    }
    return out + "}";
}

static inline Nodo* buildBST(initializer_list<int> values) {
    Nodo* root = nullptr;
    for (int value : values) {
        Nodo** link = &root;
        while (*link) {
            if (value == (*link)->dato) break;
            link = value < (*link)->dato ? &(*link)->izquierdo : &(*link)->derecho;
        }
        if (!*link) *link = new Nodo{value, nullptr, nullptr};
    }
    return root;
}

static inline vector<vector<int>> buildAdj(int n, initializer_list<pair<int,int>> edges) {
    vector<vector<int>> g(n);
    for (auto edge : edges) g[edge.first].push_back(edge.second);
    return g;
}

static inline vector<vector<int>> buildMatrix(int n, initializer_list<pair<int,int>> edges) {
    vector<vector<int>> g(n, vector<int>(n));
    for (auto edge : edges) g[edge.first][edge.second] = 1;
    return g;
}
