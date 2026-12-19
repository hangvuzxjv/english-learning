import { useEffect, useState } from 'react';
import { Avatar, Card, Col, Empty, Row, Spin, Table, Tag } from 'antd';
import { BookOutlined, FireOutlined, TeamOutlined } from '@ant-design/icons';
import PageTitle from '../components/PageTitle';
import { api, getErrorMessage } from '../services/api';
import { message } from 'antd';

const statCards = [
  { key: 'total_users', title: 'Tổng người dùng', icon: <TeamOutlined />, tone: 'violet', format: (value) => value?.toLocaleString('vi-VN') },
  { key: 'completed_lessons', title: 'Bài học đã hoàn thành', icon: <BookOutlined />, tone: 'green', format: (value) => value?.toLocaleString('vi-VN') },
  { key: 'active_users_7_days', title: 'Hoạt động 7 ngày', icon: <FireOutlined />, tone: 'orange', format: (value) => value?.toLocaleString('vi-VN') },
];

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [statsResponse, leaderboardResponse] = await Promise.all([
          api.get('/api/progress/stats'),
          api.get('/api/progress/leaderboard', { params: { period: 'all' } }),
        ]);
        setStats(statsResponse.data.data);
        setLeaders((leaderboardResponse.data.data.top || []).slice(0, 10));
      } catch (error) {
        messageApi.error(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [messageApi]);

  const columns = [
    { title: 'Hạng', dataIndex: 'rank', width: 76, render: (rank) => <span className={`rank-badge rank-${rank}`}>{rank}</span> },
    {
      title: 'Người học',
      dataIndex: 'name',
      render: (name, record) => (
        <div className="table-user">
          <Avatar src={record.avatar}>{(name || 'N').charAt(0).toUpperCase()}</Avatar>
          <span>{name || `Người dùng #${record.id}`}</span>
        </div>
      ),
    },
    { title: 'Kinh nghiệm', dataIndex: 'xp', align: 'right', render: (xp) => <Tag color="purple">{Number(xp).toLocaleString('vi-VN')} XP</Tag> },
  ];

  return (
    <>
      {contextHolder}
      <PageTitle title="Tổng quan" subtitle="Theo dõi hoạt động và tiến độ học tập." />
      {loading ? <div className="page-spinner"><Spin size="large" /></div> : (
        <>
          <Row gutter={[16, 16]} className="stats-row">
            {statCards.map((item) => (
              <Col xs={24} md={8} key={item.key}>
                <Card className="stat-card">
                  <div className={`stat-icon ${item.tone}`}>{item.icon}</div>
                  <div className="stat-label">{item.title}</div>
                  <div className="stat-value">{item.format(stats?.[item.key] ?? 0)}</div>
                </Card>
              </Col>
            ))}
          </Row>
          <Card className="content-card" title="Bảng xếp hạng người học" extra={<Tag color="blue">Tích lũy toàn thời gian</Tag>}>
            <Table
              rowKey="id"
              columns={columns}
              dataSource={leaders}
              pagination={false}
              locale={{ emptyText: <Empty description="Chưa có dữ liệu xếp hạng" /> }}
            />
          </Card>
        </>
      )}
    </>
  );
}
