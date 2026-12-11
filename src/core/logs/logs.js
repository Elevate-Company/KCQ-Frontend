import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../config';
import { toast } from 'react-toastify';
import axios from 'axios';
import { LuAlertCircle, LuHistory, LuX } from 'react-icons/lu';
import '../../css/logs/logs.css';
import StatusBadge, { statusLabel } from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonRows } from '../../components/ui/Skeleton';
import { formatDateTime } from '../../utils/format';

function Logs() {
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [filterModel, setFilterModel] = useState('');
  const [filterAction, setFilterAction] = useState('');

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      const token = localStorage.getItem('accessToken');

      if (!token) {
        setError('Authentication required');
        setLoading(false);
        return;
      }

      try {
        const apiUrl = API_BASE_URL;
        const response = await axios.get(`${apiUrl}/api/logs/`, {
          headers: {
            'Authorization': `Token ${token}`
          }
        });

        setLogs(response.data);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching logs:', err);
        setError('Failed to fetch logs: ' + (err.response?.data?.error || err.message));
        toast.error('Failed to fetch logs');
        setLoading(false);
      }
    };

    fetchLogs();
  }, []);

  // Asia/Manila, e.g. "Dec 12, 2026 · 7:52 AM"
  const formatTimestamp = (timestamp) => formatDateTime(timestamp);

  const filteredLogs = logs.filter(log => {
    const modelMatch = filterModel ? log.model_name.toLowerCase().includes(filterModel.toLowerCase()) : true;
    const actionMatch = filterAction ? log.action.toLowerCase().includes(filterAction.toLowerCase()) : true;
    return modelMatch && actionMatch;
  });

  const uniqueModels = [...new Set(logs.map(log => log.model_name))];
  const uniqueActions = [...new Set(logs.map(log => log.action))];

  const isFiltered = Boolean(filterModel || filterAction);
  const clearFilters = () => {
    setFilterModel('');
    setFilterAction('');
  };

  return (
    <div className="logs-page">
      <div className="kcq-toolbar logs-toolbar">
        <div className="kcq-field logs-filter">
          <label htmlFor="modelFilter" className="logs-filter-label">Model</label>
          <select
            id="modelFilter"
            className="form-select"
            value={filterModel}
            onChange={(e) => setFilterModel(e.target.value)}
          >
            <option value="">All models</option>
            {uniqueModels.map(model => (
              <option key={model} value={model}>{model}</option>
            ))}
          </select>
        </div>
        <div className="kcq-field logs-filter">
          <label htmlFor="actionFilter" className="logs-filter-label">Action</label>
          <select
            id="actionFilter"
            className="form-select"
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
          >
            <option value="">All actions</option>
            {uniqueActions.map(action => (
              <option key={action} value={action}>{statusLabel(action)}</option>
            ))}
          </select>
        </div>
        {isFiltered && (
          <button type="button" className="btn btn-ghost" onClick={clearFilters}>
            <LuX size={14} strokeWidth={1.75} aria-hidden="true" />
            Clear filters
          </button>
        )}
        <div className="kcq-toolbar-spacer" />
        {!loading && (
          <span className="logs-count" aria-live="polite">
            Showing {filteredLogs.length} of {logs.length} logs
          </span>
        )}
      </div>

      {error && (
        <div className="kcq-alert tone-bad" role="alert">
          <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <section className="kcq-card" aria-label="Activity logs">
        <div className="kcq-table-wrap">
          <table className="kcq-table logs-table">
            <thead>
              <tr>
                <th scope="col" className="logs-col-date">Date &amp; time</th>
                <th scope="col" className="logs-col-user">User</th>
                <th scope="col" className="logs-col-action">Action</th>
                <th scope="col" className="logs-col-model">Model</th>
                <th scope="col" className="logs-col-obj">Object ID</th>
                <th scope="col">Details</th>
                <th scope="col" className="logs-col-ip">IP address</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows rows={5} cols={7} />
              ) : (
                filteredLogs.map((log, index) => (
                  <tr key={index}>
                    <td className="kcq-tnum">{formatTimestamp(log.timestamp)}</td>
                    <td className="kcq-cell-strong" title={log.user}>{log.user}</td>
                    <td>
                      <StatusBadge status={log.action} dot={false} className="logs-pill" />
                    </td>
                    <td>{log.model_name}</td>
                    <td className="kcq-tnum">{log.object_id}</td>
                    <td className="logs-details" title={log.details}>{log.details}</td>
                    <td className="kcq-tnum">{log.ip_address}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!loading && filteredLogs.length === 0 && (
          <EmptyState
            icon={LuHistory}
            title="No logs found"
            text={isFiltered ? 'Nothing matches these filters.' : 'Activity appears here as staff use the system.'}
          />
        )}
      </section>
    </div>
  );
}

export default Logs;
