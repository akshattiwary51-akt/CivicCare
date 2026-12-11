"""Add perceptual image metadata and analytics timestamps."""
from alembic import op
import sqlalchemy as sa
from app.database.session import Base
from app.models import *  # noqa: F403

revision = "0002_phase6_imaging_analytics"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def _columns(table: str) -> set[str]:
    return {column["name"] for column in sa.inspect(op.get_bind()).get_columns(table)}


def upgrade():
    # Create tables introduced after the first schema release; create_all leaves existing tables intact.
    Base.metadata.create_all(bind=op.get_bind(), checkfirst=True)
    additions = {
        "environmental_reports": [
            ("image_hash", sa.Column("image_hash", sa.String(16), nullable=True)),
            ("resolved_at", sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True)),
        ],
        "reward_transactions": [
            ("report_id", sa.Column("report_id", sa.String(36), sa.ForeignKey("environmental_reports.id", ondelete="RESTRICT"), nullable=True)),
            ("semester", sa.Column("semester", sa.Integer(), nullable=True)),
            ("verified_hours", sa.Column("verified_hours", sa.Numeric(7, 2), nullable=False, server_default="0")),
        ],
        "activity_participants": [
            ("created_at", sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now())),
        ],
    }
    for table, columns in additions.items():
        existing = _columns(table)
        for name, column in columns:
            if name not in existing:
                op.add_column(table, column)
    op.create_index("ix_environmental_reports_image_hash", "environmental_reports", ["image_hash"], if_not_exists=True)
    op.create_index("ix_environmental_reports_resolved_at", "environmental_reports", ["resolved_at"], if_not_exists=True)
    op.create_index("uq_reward_report_student", "reward_transactions", ["report_id", "student_id"], unique=True, if_not_exists=True)


def downgrade():
    op.drop_index("uq_reward_report_student", table_name="reward_transactions")
    op.drop_index("ix_environmental_reports_resolved_at", table_name="environmental_reports")
    op.drop_index("ix_environmental_reports_image_hash", table_name="environmental_reports")
    # New tables and added metadata are retained to avoid deleting earned records on rollback.
