
from pathlib import Path
from datetime import datetime

from sqlalchemy import (
    create_engine,
    Column,
    Integer,
    String,
    Text,
    Float,
    DateTime,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.orm import declarative_base, sessionmaker, relationship


# ---------------- DATABASE CONNECTION ----------------

BASE_DIR = Path(__file__).resolve().parent
DATABASE_URL = f"sqlite:///{BASE_DIR / 'voicelearn.db'}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

Base = declarative_base()


# ---------------- USERS ----------------

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False)  # student or teacher
    created_at = Column(DateTime, default=datetime.utcnow)

    taught_classes = relationship(
        "ClassRoom",
        back_populates="teacher",
    )


# ---------------- CLASSES ----------------

class ClassRoom(Base):
    __tablename__ = "classes"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    teacher_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    teacher = relationship("User", back_populates="taught_classes")
    enrollments = relationship(
        "Enrollment",
        back_populates="classroom",
        cascade="all, delete-orphan",
    )


# ---------------- STUDENT ENROLLMENTS ----------------

class Enrollment(Base):
    __tablename__ = "enrollments"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    class_id = Column(Integer, ForeignKey("classes.id"), nullable=False)

    __table_args__ = (
        UniqueConstraint("student_id", "class_id"),
    )

    classroom = relationship("ClassRoom", back_populates="enrollments")


# ---------------- UPLOADED STUDY MATERIALS ----------------

class Material(Base):
    __tablename__ = "materials"

    id = Column(Integer, primary_key=True, index=True)
    teacher_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    uploaded_at = Column(DateTime, default=datetime.utcnow)


# ---------------- EXAMS ----------------
class Exam(Base):
    __tablename__ = "exams"


    id = Column(Integer, primary_key=True, index=True)
    teacher_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    creator_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=True)
    class_id = Column(Integer, ForeignKey("classes.id"), nullable=True)
    title = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    questions = relationship(
        "Question",
        back_populates="exam",
        cascade="all, delete-orphan",
    )


# ---------------- EXAM QUESTIONS ----------------

class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    exam_id = Column(Integer, ForeignKey("exams.id"), nullable=False)
    question_text = Column(Text, nullable=False)
    question_type = Column(String(30), nullable=False)
    options = Column(Text, nullable=True)
    correct_answer = Column(Text, nullable=False)
    explanation = Column(Text, nullable=True)
    points = Column(Float, default=1.0)

    exam = relationship("Exam", back_populates="questions")


# ---------------- STUDENT EXAM ATTEMPTS ----------------

class Attempt(Base):
    __tablename__ = "attempts"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    exam_id = Column(Integer, ForeignKey("exams.id"), nullable=False)
    score = Column(Float, nullable=True)
    total_points = Column(Float, nullable=True)
    submitted_at = Column(DateTime, default=datetime.utcnow)


# ---------------- STUDENT ANSWERS ----------------

class Answer(Base):
    __tablename__ = "answers"

    id = Column(Integer, primary_key=True, index=True)
    attempt_id = Column(Integer, ForeignKey("attempts.id"), nullable=False)
    question_id = Column(Integer, ForeignKey("questions.id"), nullable=False)
    answer_text = Column(Text, nullable=True)
    points_awarded = Column(Float, nullable=True)


# ---------------- DATABASE INITIALIZATION ----------------

def init_db():
    Base.metadata.create_all(bind=engine)

    # Add the explanation column to existing databases if needed.
    with engine.begin() as connection:
        columns = connection.exec_driver_sql(
            "PRAGMA table_info(questions)"
        ).fetchall()

        column_names = {column[1] for column in columns}

        if "explanation" not in column_names:
            connection.exec_driver_sql(
                "ALTER TABLE questions ADD COLUMN explanation TEXT"
            )


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ---------------- RECORDING TRANSCRIPTS ----------------

class Transcript(Base):
    __tablename__ = "transcripts"

    filename = Column(String(255), primary_key=True)
    transcript = Column(Text, nullable=False)
    language = Column(String(20), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
