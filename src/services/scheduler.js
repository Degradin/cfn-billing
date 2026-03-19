const cron = require('node-cron');
const { db } = require('../database');
const { generateReport } = require('../utils/formatters');

let scheduledTask = null;

const getReportDay = () => {
  return new Promise((resolve, reject) => {
    db.get('SELECT report_day FROM settings LIMIT 1', (err, row) => {
      if (err) reject(err);
      else resolve(row ? row.report_day : 1);
    });
  });
};

const setReportDay = (day) => {
  return new Promise((resolve, reject) => {
    if (day < 1 || day > 31) {
      reject(new Error('Day must be between 1 and 31'));
      return;
    }
    
    db.run('UPDATE settings SET report_day = ?', [day], (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
};

const scheduleReports = (bot, chatId, callback) => {
  if (scheduledTask) {
    scheduledTask.stop();
  }

  const scheduleNextReport = async () => {
    const reportDay = await getReportDay();
    const cronExpression = `0 9 ${reportDay} * *`;
    
    scheduledTask = cron.schedule(cronExpression, async () => {
      try {
        const report = await generateReport();
        await bot.telegram.sendMessage(chatId, report, { parse_mode: 'HTML' });
        
        db.run('UPDATE settings SET last_report_date = CURRENT_TIMESTAMP');
        
        if (callback) {
          callback(null, 'Report sent successfully');
        }
      } catch (error) {
        console.error('Error sending scheduled report:', error);
        if (callback) {
          callback(error);
        }
      }
    });

    console.log(`Report scheduled for day ${reportDay} at 09:00 UTC`);
  };

  scheduleNextReport();
};

const stopScheduler = () => {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
};

module.exports = {
  getReportDay,
  setReportDay,
  scheduleReports,
  stopScheduler
};
