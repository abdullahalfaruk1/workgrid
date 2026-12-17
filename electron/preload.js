'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('workgridDesktop', {
  isDesktop: true,
  platform: process.platform,
  exportReport: (reportData) => ipcRenderer.invoke('desktop:export-report', reportData),
  notify: (title, body) => ipcRenderer.invoke('desktop:notify', { title, body })
});